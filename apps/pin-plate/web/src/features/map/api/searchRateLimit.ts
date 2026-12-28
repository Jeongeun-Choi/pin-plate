export const SEARCH_RATE_LIMIT_MESSAGE = {
  title: '검색을 잠시 쉬어야 해요',
  description: '잠시 후 다시 시도해 주세요.',
};

export class SearchRateLimitError extends Error {
  constructor() {
    super('search_rate_limited');
    this.name = 'SearchRateLimitError';
  }
}
