import { useEffect, useRef, useState, KeyboardEvent } from 'react';
import { Place, PlaceSearchResponse } from '../types/search';
import * as styles from './styles/LocationSearch.css';
import { IcSearch, IcMarker, Input, Spinner } from '@pin-plate/ui';
import { useToast } from '@/providers/ToastProvider';
import {
  SEARCH_RATE_LIMIT_MESSAGE,
  SearchRateLimitError,
} from '@/features/map/api/searchRateLimit';

interface LocationSearchProps {
  inputId?: string;
  currentLocation?: { lat: number; lng: number } | null;
  onSelectPlace?: (place: Place) => void;
}

const LocationSearch = ({
  inputId,
  currentLocation,
  onSelectPlace,
}: LocationSearchProps) => {
  const [searchResults, setSearchResults] = useState<Place[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const locationRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const { showErrorToast } = useToast();

  const handleSearch = async () => {
    const location = locationRef.current?.value;
    if (!location) return;

    setIsLoading(true);
    setHasSearched(true);
    try {
      const params = new URLSearchParams({ query: location });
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
      setSearchResults([]);
      showErrorToast(
        error instanceof SearchRateLimitError
          ? SEARCH_RATE_LIMIT_MESSAGE
          : {
              title: '검색 중 오류가 발생했어요',
              description: '잠시 후 다시 검색해 주세요.',
            },
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleEnter = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  // 결과가 모달 아래쪽에 가려지지 않도록 보이는 곳까지 스크롤한다.
  useEffect(() => {
    if (hasSearched && !isLoading) {
      resultsRef.current?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [hasSearched, isLoading, searchResults]);

  return (
    <div className={styles.container}>
      <div className={styles.searchContainer}>
        <Input
          id={inputId}
          ref={locationRef}
          className={styles.searchInput}
          placeholder="장소를 입력하세요"
          onKeyDown={handleEnter}
          unstyled
        />
        <button
          type="button"
          onClick={handleSearch}
          className={styles.searchButton}
        >
          <IcSearch width={20} height={20} />
          검색
        </button>
      </div>

      {hasSearched && (
        <div ref={resultsRef} className={styles.resultsContainer}>
          {isLoading ? (
            <div className={styles.emptyState}>
              <Spinner size={36} />
            </div>
          ) : (
            <ul className={styles.resultsList}>
              {searchResults.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={styles.resultItem}
                    onClick={() => {
                      onSelectPlace?.(item);
                    }}
                  >
                    <div className={styles.iconWrapper}>
                      <IcMarker width={20} height={20} />
                    </div>
                    <div className={styles.textContent}>
                      <div className={styles.resultItemTitle}>
                        {item.place_name}
                      </div>
                      {item.category_group_name && (
                        <div className={styles.resultItemCategory}>
                          {item.category_group_name}
                        </div>
                      )}
                      <div className={styles.resultItemAddress}>
                        {item.road_address_name || item.address_name}
                      </div>
                      {item.phone && (
                        <div className={styles.resultItemPhone}>
                          📞 {item.phone}
                        </div>
                      )}
                    </div>
                  </button>
                </li>
              ))}
              {!isLoading && searchResults.length === 0 && (
                <p className={styles.emptyState}>검색 결과가 없습니다.</p>
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export default LocationSearch;
