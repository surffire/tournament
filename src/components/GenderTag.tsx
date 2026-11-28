import React from 'react';
import { GenderGroup } from '../types/tournament';

interface GenderTagProps {
  gender?: GenderGroup;
  size?: 'sm' | 'md';
}

export const GenderTag: React.FC<GenderTagProps> = ({ gender, size = 'sm' }) => {
  if (!gender) return null;
  const dims = size === 'sm' ? 'w-4 h-4 text-[10px]' : 'w-5 h-5 text-[11px]';
  const color = gender === 'F' ? 'bg-[#FBA6A6] text-[#0B1F3A]' : 'bg-[#67CEEB] text-[#0B1F3A]';

  return (
    <span
      className={`${dims} ${color} rounded-[4px] inline-flex items-center justify-center font-mono font-bold leading-none shrink-0 align-middle`}
      aria-label={gender === 'F' ? 'Female' : 'Male'}
    >
      {gender}
    </span>
  );
};
