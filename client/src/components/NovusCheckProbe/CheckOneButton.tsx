import React from 'react';

type CheckOneButtonProps = {
  onCheckOne: () => void;
};

export default function CheckOneButton({ onCheckOne }: CheckOneButtonProps) {
  return (
    <div className="flex items-center">
      <button className="rounded px-2 py-1" onClick={onCheckOne}>
        Check one
      </button>
    </div>
  );
}
