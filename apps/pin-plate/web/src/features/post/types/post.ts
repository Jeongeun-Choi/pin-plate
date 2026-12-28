export type PostVisibility = 'private' | 'public';

export interface CreatePostPayload {
  client_id?: string;
  place_id?: string;
  content: string;
  rating: number | null;
  visited_on: string;
  image_urls: string[];
  image_keys?: string[];
  place_name: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  kakao_place_id: string | null;
  user_id: string;
  tags: string[];
  visibility: PostVisibility;
  is_place_public: boolean;
}

export interface Post extends Omit<
  CreatePostPayload,
  'client_id' | 'place_id'
> {
  id: number;
  place_id: string | null;
  created_at: string;
}

export type PlaceVisitsCursor = string;

export interface PlaceVisitsResponse {
  items: Post[];
  totalCount: number;
  nextCursor: PlaceVisitsCursor | null;
}
