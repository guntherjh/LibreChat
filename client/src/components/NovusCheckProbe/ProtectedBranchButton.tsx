import React from 'react';

type ProtectedBranchButtonProps = {
  onProtected: () => void;
};

export default function ProtectedBranchButton({ onProtected }: ProtectedBranchButtonProps) {
  return (
    <div className="flex items-center">
      <button className="rounded px-2 py-1" onClick={onProtected}>
        Protected branch
      </button>
    </div>
  );
}
// retrigger: new head so remediation is enqueued
