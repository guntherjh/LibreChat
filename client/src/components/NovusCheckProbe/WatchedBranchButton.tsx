import React from 'react';

type WatchedBranchButtonProps = {
  onWatched: () => void;
};

export default function WatchedBranchButton({ onWatched }: WatchedBranchButtonProps) {
  return (
    <div className="flex items-center">
      <button data-novus-id="global-watched-branch" className="rounded px-2 py-1" onClick={onWatched}>
        Watched branch
      </button>
    </div>
  );
}
