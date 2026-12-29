// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

const readSql = (file: string) =>
  readFileSync(path.resolve(__dirname, '..', file), 'utf8');

const UNIFY_USERS = 'migrations/20261223000300_unify_app_users.sql';
const ADD_VISIBILITY = 'migrations/20261225000000_add_post_visibility.sql';
const EMAIL_USER = '11111111-1111-4111-8111-111111111111';
const OTHER_USER = '22222222-2222-4222-8222-222222222222';
const NEW_USER = '33333333-3333-4333-8333-333333333333';

let baseDb: PGlite;
let db: PGlite;

const count = async (query: string, params: unknown[] = []) => {
  const { rows } = await db.query<{ total: number }>(
    `select count(*)::int as total from ${query}`,
    params,
  );
  return rows[0].total;
};

const addAuthUser = (id: string, email: string, isConfirmed = true) =>
  db.query(
    `insert into auth.users (id, email, email_confirmed_at) values ($1, $2, $3)`,
    [id, email, isConfirmed ? new Date() : null],
  );

const addAppUser = (id: string, email: string, isVerified = true) =>
  db.query(
    `insert into public."user" (id, name, email, "emailVerified") values ($1, 'name', $2, $3)`,
    [id, email, isVerified],
  );

const addGoogleSession = async (userId: string) => {
  await db.query(
    `insert into public.account (id, "accountId", "providerId", "userId")
     values ('account-1', 'google-1', 'google', $1)`,
    [userId],
  );
  await db.query(
    `insert into public.session (id, token, "userId") values ('session-1', 'token-1', $1)`,
    [userId],
  );
};

const addRecords = async (userId: string, slug: string) => {
  const { rows } = await db.query<{ id: string }>(
    `insert into public.places (user_id, kakao_place_id, place_name)
     values ($1, 'kakao-1', 'cafe') returning id`,
    [userId],
  );
  await db.query(
    `insert into public.posts (user_id, place_name, place_id) values ($1, 'cafe', $2)`,
    [userId, rows[0].id],
  );
  await db.query(
    `insert into public.shared_maps (owner_id, slug, title, criteria_type, place_count)
     values ($1, $2, 'map', 'manual', 1)`,
    [userId, slug],
  );
  return rows[0].id;
};

beforeAll(async () => {
  baseDb = new PGlite();
  await baseDb.exec(readSql('__tests__/baseSchema.sql'));
  await baseDb.exec(
    readSql('migrations/20261223000000_add_post_client_id.sql'),
  );
  await baseDb.exec(readSql('migrations/20261223000100_add_rate_limits.sql'));
  await baseDb.exec(
    readSql('migrations/20261223000200_add_create_shared_map_for_owner.sql'),
  );
}, 30_000);

beforeEach(async () => {
  db = (await baseDb.clone()) as PGlite;
});

afterEach(() => db.close());
afterAll(() => baseDb.close());

describe('앱 사용자 통합', () => {
  it('막혀 있던 구글 계정은 로그인을 유지한 채 글을 저장할 수 있다', async () => {
    await addAppUser('randomBetterAuthId', 'google@example.com');
    await addGoogleSession('randomBetterAuthId');

    await db.exec(readSql(UNIFY_USERS));

    const { rows } = await db.query<{ userId: string; token: string }>(
      `select "userId", token from public.session`,
    );
    expect(rows[0].token).toBe('token-1');
    await addRecords(rows[0].userId, 'slug-1');
    expect(
      await count(`public.account where "userId" = $1`, [rows[0].userId]),
    ).toBe(1);
  });

  it('인증된 이메일이 같으면 글을 가진 기존 계정으로 합친다', async () => {
    await addAuthUser(EMAIL_USER, 'Same@Example.com');
    await db.query(
      `insert into public.profiles (id, nickname) values ($1, '기존닉네임')`,
      [EMAIL_USER],
    );
    await addRecords(EMAIL_USER, 'slug-1');
    await addAppUser(NEW_USER, 'same@example.com');
    await addGoogleSession(NEW_USER);

    await db.exec(readSql(UNIFY_USERS));

    expect(
      await count(`public.session where "userId" = $1`, [EMAIL_USER]),
    ).toBe(1);
    expect(await count(`public."user"`)).toBe(1);
    expect(await count(`public.posts where user_id = $1`, [EMAIL_USER])).toBe(
      1,
    );
    expect(await count(`public.profiles where nickname = '기존닉네임'`)).toBe(
      1,
    );
  });

  it('미인증 시험 계정은 바꾸지 않는다', async () => {
    await addAppUser('smokeAccountId', 'smoke@example.com', false);

    await db.exec(readSql(UNIFY_USERS));

    expect(await count(`public."user" where id = 'smokeAccountId'`)).toBe(1);
    expect(await count('public.profiles')).toBe(0);
  });

  it.each([
    [
      '미인증 계정이 인증된 이메일을 쓰고 있을 때',
      async () => {
        await addAuthUser(EMAIL_USER, 'same@example.com');
        await addAppUser('unverifiedId', 'same@example.com', false);
      },
      'unverified_conflicts=1',
    ],
    [
      '대소문자만 다른 이메일이 있을 때',
      async () => {
        await addAppUser('firstId', 'same@example.com');
        await addAppUser('secondId', 'Same@example.com');
      },
      'duplicate_emails=1',
    ],
    [
      '옮길 id를 다른 이메일이 쓰고 있을 때',
      async () => {
        await addAuthUser(EMAIL_USER, 'same@example.com');
        await addAppUser(EMAIL_USER, 'other@example.com');
        await addAppUser('googleId', 'same@example.com');
      },
      'id_collisions=1',
    ],
  ])('%s 아무것도 바꾸지 않고 중단한다', async (_name, arrange, reason) => {
    await arrange();
    const before = await db.query(`select id from public."user" order by id`);

    await expect(db.exec(readSql(UNIFY_USERS))).rejects.toThrow(reason);
    await db.exec('rollback');

    const after = await db.query(`select id from public."user" order by id`);
    expect(after.rows).toEqual(before.rows);
    expect(
      await count(
        `information_schema.tables where table_name = 'private_user_id_changes'`,
      ),
    ).toBe(0);
  });

  describe('적용한 뒤', () => {
    beforeEach(() => db.exec(readSql(UNIFY_USERS)));

    it('새 구글 가입자는 프로필이 생기고 바로 글을 저장한다', async () => {
      await addAppUser(NEW_USER, 'new@example.com');

      expect(await count('public.profiles where id = $1', [NEW_USER])).toBe(1);
      await expect(addRecords(NEW_USER, 'slug-1')).resolves.toBeTruthy();
    });

    it('uuid가 아닌 새 계정은 반쪽으로 남지 않고 거절된다', async () => {
      await expect(addAppUser('notUuid', 'new@example.com')).rejects.toThrow();
      expect(await count(`public."user"`)).toBe(0);
    });

    it('이메일을 인증해야 구글과 연결할 계정이 생긴다', async () => {
      await addAuthUser(EMAIL_USER, 'later@example.com', false);
      expect(await count('public.profiles')).toBe(1);
      expect(await count(`public."user"`)).toBe(0);

      await db.query(
        'update auth.users set email_confirmed_at = now() where id = $1',
        [EMAIL_USER],
      );

      expect(
        await count(`public."user" where id = $1 and "emailVerified"`, [
          EMAIL_USER,
        ]),
      ).toBe(1);
    });

    it('가입과 동시에 인증된 이메일도 연결된다', async () => {
      await addAuthUser(EMAIL_USER, 'now@example.com');
      expect(await count(`public."user" where id = $1`, [EMAIL_USER])).toBe(1);
    });

    it('구글 계정이 이미 쓰는 이메일이어도 인증은 막지 않는다', async () => {
      await addAppUser(NEW_USER, 'same@example.com');
      await addAuthUser(EMAIL_USER, 'same@example.com');

      expect(await count('auth.users')).toBe(1);
      expect(await count(`public."user"`)).toBe(1);
    });

    it('존재하지 않는 사용자의 글은 거절한다', async () => {
      await expect(addRecords(OTHER_USER, 'slug-1')).rejects.toThrow();
    });

    it('탈퇴하면 본인 데이터만 모두 지운다', async () => {
      await addAuthUser(EMAIL_USER, 'mine@example.com');
      await addAppUser(OTHER_USER, 'other@example.com');
      await addGoogleSession(EMAIL_USER);
      await addRecords(EMAIL_USER, 'slug-1');
      await addRecords(OTHER_USER, 'slug-2');

      await db.query('select public.delete_app_user($1)', [EMAIL_USER]);

      expect(await count('auth.users')).toBe(0);
      expect(await count('public.session')).toBe(0);
      expect(await count('public.account')).toBe(0);
      for (const table of ['profiles', 'posts', 'places', 'shared_maps']) {
        expect(await count(`public.${table}`), table).toBe(1);
      }
    });

    it('서버만 탈퇴 함수를 실행할 수 있다', async () => {
      const { rows } = await db.query<Record<string, boolean>>(`
        select has_function_privilege('anon', 'public.delete_app_user(uuid)', 'execute') as anon,
          has_function_privilege('authenticated', 'public.delete_app_user(uuid)', 'execute') as authenticated,
          has_function_privilege('service_role', 'public.delete_app_user(uuid)', 'execute') as service_role
      `);
      expect(rows[0]).toEqual({
        anon: false,
        authenticated: false,
        service_role: true,
      });
    });

    it.each(['user', 'account', 'session', 'verification'])(
      '브라우저 권한으로는 %s 테이블을 읽거나 바꿀 수 없다',
      async (table) => {
        for (const role of ['anon', 'authenticated']) {
          const { rows } = await db.query<{ allowed: boolean }>(
            `select has_table_privilege($1, $2, 'select, insert, update, delete') as allowed`,
            [role, `public.${table}`],
          );
          expect(rows[0].allowed, role).toBe(false);
        }
      },
    );

    it('동기화를 껐다가 복구 SQL로 빠진 계정을 채운다', async () => {
      await db.exec(readSql('rollback/20261223000300_disable_email_sync.sql'));
      await addAuthUser(EMAIL_USER, 'missed@example.com');
      expect(await count(`public."user"`)).toBe(0);

      const repair = readSql('rollback/20261223000300_repair_app_users.sql');
      await db.exec(repair);
      await db.exec(repair);

      expect(await count(`public."user"`)).toBe(1);
      expect(await count('public.profiles')).toBe(1);
    });

    it('확인 쿼리 두 개가 실행된다', async () => {
      const [preflight] = await db.exec(
        readSql('checks/20261223_google_signup_preflight.sql').replaceAll(
          "'postgres'",
          'current_user',
        ),
      );
      const [postcheck] = await db.exec(
        readSql('checks/20261223_google_signup_postcheck.sql'),
      );
      expect(preflight.rows).toHaveLength(10);
      expect(postcheck.rows).toHaveLength(5);
    });
  });
});

describe('1단계 마이그레이션', () => {
  const consume = async (limits: object[]) => {
    const { rows } = await db.query<{ allowed: boolean }>(
      'select public.consume_rate_limits($1::jsonb) as allowed',
      [JSON.stringify(limits)],
    );
    return rows[0].allowed;
  };

  it('검색 한도를 넘으면 거절하고 다른 한도는 차감하지 않는다', async () => {
    const day = { key: 'shared', limit: 100, window_seconds: 604_800 };
    const user = { key: 'user', limit: 2, window_seconds: 604_800 };

    expect(await consume([user, day])).toBe(true);
    expect(await consume([user, day])).toBe(true);
    expect(await consume([user, day])).toBe(false);

    const { rows } = await db.query<{ request_count: number }>(
      `select request_count from public.rate_limits where key like 'shared|%'`,
    );
    expect(rows[0].request_count).toBe(2);
  });

  it('같은 사용자의 같은 client_id 글은 한 번만 저장된다', async () => {
    await addAuthUser(EMAIL_USER, 'mine@example.com');
    const insert = () =>
      db.query(
        `insert into public.posts (user_id, place_name, client_id) values ($1, 'cafe', $2)`,
        [EMAIL_USER, NEW_USER],
      );

    await insert();
    await expect(insert()).rejects.toMatchObject({ code: '23505' });
  });

  it('본인 장소로만 공유 지도를 만든다', async () => {
    await addAuthUser(EMAIL_USER, 'mine@example.com');
    await addAuthUser(OTHER_USER, 'other@example.com');
    const placeId = await addRecords(EMAIL_USER, 'existing');
    const create = (ownerId: string | null, slug: string) =>
      db.query(
        `select public.create_shared_map_for_owner($1, $2, 'map', '', 'manual', '', null, $3::jsonb)`,
        [
          ownerId,
          slug,
          JSON.stringify([
            {
              source_place_id: placeId,
              kakao_place_id: 'kakao-1',
              place_name: 'cafe',
              address: 'Seoul',
              lat: 37,
              lng: 127,
              status: 'visited',
              tags: [],
              visit_count: 1,
              sort_order: 0,
            },
          ]),
        ],
      );

    await create(EMAIL_USER, 'mine');
    await expect(create(OTHER_USER, 'theirs')).rejects.toThrow(
      'shared_map_place_not_owned',
    );
    await expect(create(null, 'nobody')).rejects.toThrow(
      'shared_map_requires_owner',
    );
    expect(await count('public.shared_map_places')).toBe(1);
  });
});

describe('글 공개 범위', () => {
  beforeEach(async () => {
    await db.exec(readSql(UNIFY_USERS));
    await addAuthUser(EMAIL_USER, 'writer@example.com');
    await addRecords(EMAIL_USER, 'slug-1');
    await db.exec(readSql(ADD_VISIBILITY));
  });

  it('기존 글은 모두 나만 보기로 남는다', async () => {
    expect(
      await count(
        `public.posts where visibility = 'private' and not is_place_public`,
      ),
    ).toBe(1);
  });

  it('장소 없는 글을 저장하되 없는 장소를 공개로 둘 수 없다', async () => {
    const insertPost = (isPlacePublic: boolean) =>
      db.query(
        `insert into public.posts (user_id, content, visibility, is_place_public)
         values ($1, '집밥', 'public', $2)`,
        [EMAIL_USER, isPlacePublic],
      );

    await insertPost(false);
    await expect(insertPost(true)).rejects.toThrow('posts_place_public_check');
  });

  it('브라우저 권한으로는 글을 만들거나 고칠 수 없다', async () => {
    for (const role of ['anon', 'authenticated']) {
      const { rows } = await db.query<{ allowed: boolean }>(
        `select has_table_privilege($1, 'public.posts', 'insert, update') as allowed`,
        [role],
      );
      expect(rows[0].allowed, role).toBe(false);
    }
  });

  it('글이 있는 장소는 지워지지 않지만 탈퇴하면 모두 지워진다', async () => {
    await expect(db.query('delete from public.places')).rejects.toThrow(
      'posts_place_id_fkey',
    );
    expect(await count('public.posts')).toBe(1);

    await db.query('select public.delete_app_user($1)', [EMAIL_USER]);

    expect(await count('public.posts')).toBe(0);
    expect(await count('public.places')).toBe(0);
  });
});
