"use client";

import { Users, UserPlus } from "lucide-react";
import { workersPageClasses as cls } from "../classes";

interface WorkerHeaderProps {
  workerCount: number;
  onAddWorker: () => void;
}

export function WorkerHeader({ workerCount, onAddWorker }: WorkerHeaderProps) {
  return (
    <div className={cls.header}>
      <div>
        <h1 className={cls.pageTitle}>
          <Users className={cls.pageTitleIcon} />
          Workers (CC)
        </h1>
        <p className={cls.workerCount}>{workerCount} workers</p>
      </div>
      <button onClick={onAddWorker} className={cls.addBtn}>
        <UserPlus className={cls.btnIcon} />
        Add Worker
      </button>
    </div>
  );
}
