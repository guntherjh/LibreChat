import React from 'react';

type ProbeButtonProps = {
  onProbe: () => void;
};

export default function ProbeButton({ onProbe }: ProbeButtonProps) {
  return (
    <div className="flex items-center">
      <button data-novus-id="global-run-probe" className="rounded px-2 py-1" onClick={onProbe}>
        Run probe
      </button>
    </div>
  );
}
