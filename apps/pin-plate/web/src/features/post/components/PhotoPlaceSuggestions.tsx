import { useId } from 'react';
import type { Place } from '../types/search';
import * as s from './PhotoPlaceSuggestions.css';

interface Props {
  places: Place[];
  isFindingPhotoPlaces: boolean;
  onSelectPlace: (place: Place) => void;
}

const PhotoPlaceSuggestions = ({
  places,
  isFindingPhotoPlaces,
  onSelectPlace,
}: Props) => {
  const labelId = useId();
  const suggestedPlaces = places.slice(0, 3);

  return (
    <>
      <div
        role="status"
        className={isFindingPhotoPlaces ? s.status : s.screenReaderStatus}
      >
        {isFindingPhotoPlaces
          ? '사진의 촬영 위치로 주변 장소를 찾고 있어요.'
          : suggestedPlaces.length > 0
            ? `사진 촬영 위치 근처에서 찾은 장소 ${suggestedPlaces.length}곳`
            : null}
      </div>
      {suggestedPlaces.length > 0 && (
        <section aria-labelledby={labelId}>
          <h3 id={labelId} className={s.label}>
            방문한 장소 선택
          </h3>
          <p className={s.description}>
            사진을 찍은 위치 근처에서 실제로 방문한 곳을 골라 주세요.
          </p>
          <ul className={s.list}>
            {suggestedPlaces.map((place) => (
              <li key={place.id}>
                <button
                  type="button"
                  className={s.placeButton}
                  onClick={() => onSelectPlace(place)}
                >
                  <span className={s.placeName}>{place.place_name}</span>
                  <span className={s.placeAddress}>
                    {place.road_address_name || place.address_name}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
};

export default PhotoPlaceSuggestions;
