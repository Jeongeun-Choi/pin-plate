'use client';

import { useEffect, useRef } from 'react';
import { getSeoulToday } from '../utils/visitDate';
import * as styles from './VisitDateField.css';

interface Props {
  id: string;
  value: string;
  error: string | null;
  onChange: (visitedOn: string) => void;
}

const VisitDateField = ({ id, value, error, onChange }: Props) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = `${id}-error`;

  useEffect(() => {
    if (error) {
      inputRef.current?.focus();
    }
  }, [error]);

  return (
    <div className={styles.fieldWrapper}>
      <label htmlFor={id} className={styles.label}>
        먹은 날
      </label>
      <input
        ref={inputRef}
        id={id}
        type="date"
        className={styles.dateInput}
        value={value}
        max={getSeoulToday()}
        required
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && (
        <p id={errorId} className={styles.errorMessage} role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

export default VisitDateField;
