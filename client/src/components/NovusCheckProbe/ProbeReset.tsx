import React from 'react';

type ProbeResetProps = {
  onReset: () => void;
};

export default function ProbeReset({ onReset }: ProbeResetProps) {
  return (
    <div className="flex items-center">
      <button data-testid="probe-reset" className="rounded px-2 py-1" onClick={onReset}>
        Reset probe
      </button>
    </div>
  );
}
