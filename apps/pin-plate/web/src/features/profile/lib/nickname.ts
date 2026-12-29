import { z } from 'zod';

export const NICKNAME_MIN_LENGTH = 2;
export const NICKNAME_MAX_LENGTH = 20;
export const NICKNAME_LENGTH_ERROR = `닉네임은 ${NICKNAME_MIN_LENGTH}자 이상 ${NICKNAME_MAX_LENGTH}자 이하로 입력해주세요.`;

// DB의 char_length와 같이 코드 포인트 단위로 센다.
export const countNicknameLength = (nickname: string) => [...nickname].length;

export const nicknameSchema = z
  .string()
  .trim()
  .refine((nickname) => {
    const length = countNicknameLength(nickname);

    return length >= NICKNAME_MIN_LENGTH && length <= NICKNAME_MAX_LENGTH;
  }, NICKNAME_LENGTH_ERROR);
