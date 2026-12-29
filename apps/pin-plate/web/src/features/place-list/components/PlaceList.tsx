'use client';

import * as styles from './PlaceList.css';
import { useMemo, useState } from 'react';
import { getImageProps } from 'next/image';
import { useRouter } from 'next/navigation';
import { useAtom, useAtomValue } from 'jotai';
import { Card, Dropdown } from '@pin-plate/ui';
import { useSuspensePlaces } from '../../place/hooks/usePlaces';
import { searchQueryAtom } from '@/app/atoms';
import { statusFilterAtom } from '@/features/map/atoms';
import { getTrustedImageUrl } from '@/features/image/utils/imageReference';
import { ViewModeToggle } from '@/components/ViewModeToggle';
import { usePosts } from '@/features/post/hooks/usePosts';
import { formatVisitedOn } from '@/features/post/utils/visitComparison';
import type { Post } from '@/features/post/types/post';
import type { PlaceWithStats } from '@/features/place/types/place';
import {
  buildPlaceListItems,
  getRecordTitle,
  UNTITLED_RECORD_TITLE,
  type PlaceListSortType,
} from '../utils/listItems';

const CARD_IMAGE_WIDTH = 360;
const CARD_IMAGE_HEIGHT = 240;
const CARD_IMAGE_SIZES = '(min-width: 1024px) 320px, 100vw';

const PLACE_LIST_STATUS_FILTER_OPTIONS = [
  { value: 'all' as const, label: '전체' },
  { value: 'wish' as const, label: '가볼 곳' },
  { value: 'visited' as const, label: '기록한 곳' },
];

const PLACE_LIST_SORT_OPTIONS = [
  { value: 'latest', label: '최근순' },
  { value: 'rating', label: '별점순' },
];

const isPlaceListSortType = (value: string): value is PlaceListSortType =>
  value === 'latest' || value === 'rating';

const getOptimizedCardImageProps = (
  imageUrl: string | null | undefined,
  title: string,
) => {
  const trustedImageUrl = getTrustedImageUrl(imageUrl ?? null);

  if (!trustedImageUrl) {
    return { imageUrl: imageUrl ?? undefined };
  }

  const { props } = getImageProps({
    src: trustedImageUrl,
    alt: title,
    width: CARD_IMAGE_WIDTH,
    height: CARD_IMAGE_HEIGHT,
    sizes: CARD_IMAGE_SIZES,
  });

  return {
    imageUrl: props.src,
    srcSet: props.srcSet,
    sizes: props.sizes,
  };
};

export default function PlaceList() {
  const [sortBy, setSortBy] = useState<PlaceListSortType>('latest');
  const [statusFilter, setStatusFilter] = useAtom(statusFilterAtom);
  const searchQuery = useAtomValue(searchQueryAtom);
  const router = useRouter();

  const { data: places } = useSuspensePlaces();

  const { data: posts } = usePosts();

  const listItems = useMemo(
    () =>
      buildPlaceListItems({
        places,
        posts: posts ?? [],
        searchQuery,
        statusFilter,
        sortBy,
      }),
    [places, posts, searchQuery, statusFilter, sortBy],
  );
  const placeCount = listItems.filter((item) => item.kind === 'place').length;
  const recordCount = listItems.length - placeCount;

  const renderPlaceCard = (place: PlaceWithStats) => {
    const latestPost = place.posts[0];

    const handleClick = () => {
      if (latestPost) {
        router.push(`/post/${latestPost.id}`);
      }
    };

    const isWishPlace = place.status === 'wish';
    const ratingDisplay =
      isWishPlace || place.avg_rating == null
        ? ''
        : place.avg_rating.toFixed(1);
    const ratingAriaLabel = isWishPlace
      ? '가보고 싶은 장소'
      : ratingDisplay
        ? `별점 ${ratingDisplay}`
        : '별점 없음';

    const dateDisplay = place.last_visited_at
      ? new Date(place.last_visited_at).toLocaleDateString('ko-KR', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      : new Date(place.created_at).toLocaleDateString('ko-KR', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        });

    const description =
      place.status === 'wish'
        ? '아직 방문하지 않은 장소'
        : place.visit_count > 0
          ? `총 ${place.visit_count}번 방문`
          : undefined;
    const imageProps = getOptimizedCardImageProps(
      place.first_image,
      place.place_name,
    );

    return (
      <div key={place.id}>
        <Card
          onClick={handleClick}
          style={{ cursor: 'pointer' }}
          title={place.place_name}
          rating={ratingDisplay}
          ratingIcon={isWishPlace ? 'bookmark' : 'star'}
          ratingAriaLabel={ratingAriaLabel}
          location={place.address}
          description={description ?? ''}
          date={dateDisplay}
          {...imageProps}
        />
      </div>
    );
  };

  const renderRecordCard = (post: Post) => {
    const title = getRecordTitle(post.content);
    const rating = post.rating?.toFixed(1);

    return (
      <div key={`record-${post.id}`}>
        <Card
          onClick={() => router.push(`/post/${post.id}`)}
          style={{ cursor: 'pointer' }}
          title={title}
          rating={rating}
          ratingAriaLabel={rating ? `별점 ${rating}점` : undefined}
          description={
            title === UNTITLED_RECORD_TITLE ? '' : UNTITLED_RECORD_TITLE
          }
          date={formatVisitedOn(post.visited_on)}
          {...getOptimizedCardImageProps(post.image_urls[0], title)}
        />
      </div>
    );
  };

  return (
    <div className={styles.container}>
      <div className={styles.filterBar}>
        <div className={styles.filterTopRow}>
          <div className={styles.reviewCount}>
            <span className={styles.countText}>총 {placeCount}개의 장소</span>
            {recordCount > 0 && (
              <>
                {' · '}
                <span className={styles.countText}>
                  장소 없는 기록 {recordCount}개
                </span>
              </>
            )}
          </div>
          <div className={styles.filterTopActions}>
            <Dropdown
              id="place-list-sort"
              value={sortBy}
              options={PLACE_LIST_SORT_OPTIONS}
              onChange={(value) => {
                if (isPlaceListSortType(value)) {
                  setSortBy(value);
                }
              }}
              size="small"
              className={styles.sortDropdown}
              menuClassName={styles.sortDropdownMenu}
            />
            <ViewModeToggle
              className={styles.mobileViewModeToggle}
              showLabels={false}
              size="compact"
            />
          </div>
        </div>

        <div className={styles.filterControlRow}>
          <div className={styles.filterButtonGroup}>
            {PLACE_LIST_STATUS_FILTER_OPTIONS.map((option) => (
              <button
                type="button"
                key={option.value}
                className={`${styles.filterButton} ${statusFilter === option.value ? styles.activeFilterButton : ''}`}
                onClick={() => setStatusFilter(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.contentWrapper}>
        <div className={styles.grid}>
          {listItems.map((item) =>
            item.kind === 'place'
              ? renderPlaceCard(item.place)
              : renderRecordCard(item.post),
          )}
        </div>
      </div>
    </div>
  );
}
