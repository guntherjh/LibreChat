import React from 'react';

type ProbeToggleProps = {
  active: boolean;
  onToggle: () => void;
};

export default function ProbeToggle({ active, onToggle }: ProbeToggleProps) {
  return (
    <div className="flex items-center">
      <button data-testid="probe-toggle" className="rounded px-2 py-1" onClick={onToggle}>
        {active ? 'Stop probe' : 'Start probe'}
      </button>
    </div>
  );
}
