import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDeletePost } from './useDeletePost';
import { usePost } from './usePost';
import { usePostsByPlace } from './usePostsByPlace';
import { useLegacyPostsByKakaoPlace } from './useLegacyPostsByKakaoPlace';
import { usePostDetailScroll } from './usePostDetailScroll';
import { getVisitComparisonSummary } from '../utils/visitComparison';

export const usePostDetailModal = (id: string) => {
  const [editingPostId, setEditingPostId] = useState<number | null>(null);

  const router = useRouter();
  const { data: initialPost } = usePost(Number(id));
  const { mutate: deletePost } = useDeletePost();
  const placeUuid = initialPost.place_id;
  const isUuidTimeline = placeUuid !== null;
  const kakaoPlaceId = initialPost.kakao_place_id;
  const hasPlace = initialPost.place_name !== null;
  const placeName = initialPost.place_name ?? '장소 없는 기록';
  const {
    data: uuidReviewPages,
    fetchNextPage: fetchNextUuidPage,
    hasNextPage: hasNextUuidPage,
    isFetchingNextPage: isFetchingNextUuidPage,
    isPending: isUuidTimelinePending,
  } = usePostsByPlace(placeUuid);
  const {
    data: legacyReviewPages,
    fetchNextPage: fetchNextLegacyPage,
    hasNextPage: hasNextLegacyPage,
    isFetchingNextPage: isFetchingNextLegacyPage,
    isPending: isLegacyTimelinePending,
  } = useLegacyPostsByKakaoPlace(
    isUuidTimeline ? null : (kakaoPlaceId ?? null),
  );

  const uuidFirstPage = uuidReviewPages?.pages[0];
  const visitCount = isUuidTimeline ? (uuidFirstPage?.totalCount ?? 0) : null;
  const allReviews = isUuidTimeline
    ? (uuidReviewPages?.pages.flatMap((page) => page.items) ?? [])
    : kakaoPlaceId
      ? (legacyReviewPages?.pages.flatMap((page) => page) ?? [])
      : [initialPost];
  const hasNextPage = isUuidTimeline
    ? Boolean(hasNextUuidPage)
    : Boolean(hasNextLegacyPage);
  const isFetchingNextPage = isUuidTimeline
    ? isFetchingNextUuidPage
    : isFetchingNextLegacyPage;
  const isTimelinePending = isUuidTimeline
    ? isUuidTimelinePending
    : Boolean(kakaoPlaceId) && isLegacyTimelinePending;
  const fetchNextPage = isUuidTimeline
    ? fetchNextUuidPage
    : fetchNextLegacyPage;

  const { scrollRef, sectionRefs, handleScroll } = usePostDetailScroll({
    id,
    allReviews,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  });

  const editingPost =
    allReviews.find((review) => review.id === editingPostId) ?? null;
  const visitComparisonSummary = useMemo(() => {
    if (
      !isUuidTimeline ||
      !uuidFirstPage ||
      visitCount === null ||
      visitCount === 0
    ) {
      return null;
    }

    const [latestVisit, previousVisit] = uuidFirstPage.items;
    if (!latestVisit) return null;

    return getVisitComparisonSummary(
      latestVisit,
      previousVisit ?? null,
      visitCount,
    );
  }, [isUuidTimeline, uuidFirstPage, visitCount]);

  const startEdit = useCallback((postId: number) => {
    setEditingPostId(postId);
  }, []);

  const cancelEdit = useCallback(() => {
    setEditingPostId(null);
  }, []);

  const deleteReview = useCallback(
    (postId: number) => {
      if (!confirm('정말로 삭제하시겠습니까?')) return;

      const isAnchor = postId === Number(id);
      const isLast =
        visitCount !== null
          ? visitCount === 1
          : allReviews.length === 1 && !hasNextPage;

      deletePost(postId, {
        onSuccess: () => {
          if (isAnchor || isLast) router.back();
        },
      });
    },
    [id, visitCount, allReviews.length, hasNextPage, deletePost, router],
  );

  return {
    hasPlace,
    placeName,
    visitCount,
    isUuidTimeline,
    visitComparisonSummary,
    allReviews,
    editingPost,
    isEditing: editingPost !== null,
    isTimelinePending,
    startEdit,
    cancelEdit,
    deleteReview,
    scrollRef,
    sectionRefs,
    handleScroll,
    hasNextPage,
    isFetchingNextPage,
  };
};
