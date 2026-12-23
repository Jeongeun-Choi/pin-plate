export interface CreatePostPayload {
  place_id?: string;
  content: string;
  rating: number;
  visited_on: string;
  image_urls: string[];
  image_keys?: string[];
  place_name: string;
  address: string;
  lat: number;
  lng: number;
  kakao_place_id: string;
  user_id: string;
  tags: string[];
}

export interface Post extends Omit<CreatePostPayload, 'place_id' | 'rating'> {
  id: number;
  place_id: string | null;
  rating: number | null;
  created_at: string;
}

export type PlaceVisitsCursor = string;

export interface PlaceVisitsResponse {
  items: Post[];
  totalCount: number;
  nextCursor: PlaceVisitsCursor | null;
}
