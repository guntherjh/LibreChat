import React from 'react';

type CheckOneButtonProps = {
  onCheckOne: () => void;
};

export default function CheckOneButton({ onCheckOne }: CheckOneButtonProps) {
  return (
    <div className="flex items-center">
      <button data-novus-id="global-check-one" className="rounded px-2 py-1" onClick={onCheckOne}>
        Check one
      </button>
    </div>
  );
}
// retrigger: new head so any dedupe on the old head is bypassed
