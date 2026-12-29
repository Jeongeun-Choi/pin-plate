import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Post } from '../types/post';
import PostDetailContent from './PostDetailContent';

vi.mock('./PostImageCarousel', () => ({
  PostImageCarousel: () => <div data-testid="image-carousel" />,
}));

const createPost = (overrides: Partial<Post> = {}): Post => ({
  id: 1,
  place_id: '5d4e6b18-1e37-4c4f-98de-6a43cd0541fa',
  content: '좋았어요',
  rating: 4.5,
  visited_on: '2026-09-14',
  image_urls: [],
  place_name: '테스트 장소',
  address: '서울시 강남구',
  lat: 37.5,
  lng: 127,
  kakao_place_id: 'place-1',
  user_id: 'user-1',
  tags: [],
  visibility: 'private',
  is_place_public: false,
  created_at: '2020-01-01T12:34:56.000Z',
  ...overrides,
});

describe('PostDetailContent', () => {
  it('별점이 없는 기록에는 별점 배지를 표시하지 않는다', () => {
    render(<PostDetailContent post={createPost({ rating: null })} />);

    expect(screen.queryByLabelText(/별점/)).not.toBeInTheDocument();
  });

  it('별점 숫자를 텍스트와 접근 가능한 이름으로 함께 표시한다', () => {
    render(<PostDetailContent post={createPost()} />);

    expect(screen.getByLabelText('별점 4.5점')).toHaveTextContent('4.5');
  });

  it('방문일과 중복되는 생성 시각은 표시하지 않는다', () => {
    render(<PostDetailContent post={createPost()} />);

    expect(screen.queryByText(/2020/)).not.toBeInTheDocument();
  });

  it('장소 없는 기록은 기본 제목을 보여주고 주소를 숨긴다', () => {
    const { container } = render(
      <PostDetailContent
        post={createPost({
          place_id: null,
          place_name: null,
          address: null,
          lat: null,
          lng: null,
          kakao_place_id: null,
        })}
      />,
    );

    expect(screen.getByText('장소 없는 기록')).toBeInTheDocument();
    expect(screen.queryByText('서울시 강남구')).not.toBeInTheDocument();
    expect(container.querySelector('svg')).toBeNull();
  });
});
