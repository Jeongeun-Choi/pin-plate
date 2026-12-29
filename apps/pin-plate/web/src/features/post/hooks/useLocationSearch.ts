import { useState } from 'react';
import { Place, PlaceSearchResponse } from '../types/search';
import { useToast } from '@/providers/ToastProvider';
import {
  SEARCH_RATE_LIMIT_MESSAGE,
  SearchRateLimitError,
} from '@/features/map/api/searchRateLimit';

interface UseLocationSearchProps {
  currentLocation?: { lat: number; lng: number } | null;
}

export const useLocationSearch = ({
  currentLocation,
}: UseLocationSearchProps) => {
  const [searchResults, setSearchResults] = useState<Place[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const { showErrorToast } = useToast();

  const search = async (keyword: string) => {
    if (!keyword.trim()) return;

    setIsLoading(true);
    setHasSearched(true);

    try {
      const params = new URLSearchParams({ query: keyword });
      if (currentLocation) {
        params.set('x', String(currentLocation.lng));
        params.set('y', String(currentLocation.lat));
      }

      const response = await fetch(`/api/search?${params.toString()}`);
      if (response.status === 429) throw new SearchRateLimitError();
      if (!response.ok) throw new Error('search_failed');
      const data: PlaceSearchResponse = await response.json();
      setSearchResults(data.documents || []);
    } catch (error) {
      console.error('Search failed:', error);
      showErrorToast(
        error instanceof SearchRateLimitError
          ? SEARCH_RATE_LIMIT_MESSAGE
          : {
              title: '검색 중 오류가 발생했어요',
              description: '잠시 후 다시 검색해 주세요.',
            },
      );
      setSearchResults([]);
    } finally {
      setIsLoading(false);
    }
  };

  const resetSearch = () => {
    setSearchResults([]);
    setHasSearched(false);
    setIsLoading(false);
  };

  return {
    searchResults,
    isLoading,
    hasSearched,
    search,
    resetSearch,
  };
};
