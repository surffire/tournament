import React from 'react';
import { Sport } from '../types/tournament';

interface SportIconProps {
  sport: Sport;
  className?: string;
}

export const SportIcon: React.FC<SportIconProps> = ({
  sport,
  className = 'w-4 h-4',
}) => {
  switch (sport) {
    case 'padel':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          {/* Teardrop padel racket with signature perforation holes */}
          <path d="M13.5 3.2c2.9-1.1 6.1.3 7.2 3.2 1.1 2.9-.2 6.2-3 7.5l-4.2 1.7-3.4-3.4 1.7-4.2c.4-1.9 1-4.1 1.7-4.8Z" />
          <path d="M10.1 12.2 4.4 17.9a1.4 1.4 0 0 0 2 2l5.7-5.7" />
          <circle cx="14.6" cy="7.3" r="0.65" fill="currentColor" stroke="none" />
          <circle cx="17.2" cy="7.1" r="0.65" fill="currentColor" stroke="none" />
          <circle cx="15.8" cy="9.8" r="0.65" fill="currentColor" stroke="none" />
          <circle cx="18.1" cy="9.5" r="0.65" fill="currentColor" stroke="none" />
          <circle cx="6.2" cy="6.8" r="2.1" />
        </svg>
      );

    case 'pickleball':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          {/* Wide rectangular pickleball paddle + perforated ball */}
          <rect
            x="9.2"
            y="2.6"
            width="9.6"
            height="11.6"
            rx="3.2"
            transform="rotate(35 14 8.4)"
          />
          <path d="M9.7 12.8 4.4 18.1a1.4 1.4 0 0 0 2 2l5.3-5.3" />
          <circle cx="5.8" cy="6.2" r="2.3" />
          <circle cx="5.8" cy="6.2" r="0.5" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'tennis':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          {/* Stringed oval tennis racket + ball */}
          <ellipse
            cx="15.1"
            cy="8.9"
            rx="5.2"
            ry="6.6"
            transform="rotate(45 15.1 8.9)"
          />
          <path d="M10.4 13.6 4.4 19.6a1.35 1.35 0 0 0 1.9 1.9l6-6" />
          <path d="M12.3 6.2 17.8 11.7" />
          <path d="M12.4 11.6 17.9 6.1" />
          <circle cx="5.8" cy="6.5" r="2.2" />
        </svg>
      );

    case 'badminton':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          {/* Classic feathered shuttlecock */}
          <path d="M5.5 18.5a2.6 2.6 0 0 1 0-3.7l1.3-1.3 3.7 3.7-1.3 1.3a2.6 2.6 0 0 1-3.7 0Z" />
          <path d="M6.8 13.5 13.6 3.5l2.7 2.2 2.2 2.7 2.2 2.2-10.2 6.6" />
          <path d="M8.5 15.2 16.3 5.7" />
          <path d="M9.6 16.3 18.5 8.4" />
          <path d="M11 10.6l2.4 2.4" />
        </svg>
      );
  }
};
