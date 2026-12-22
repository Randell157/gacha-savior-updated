"use client";

import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useGenshinData } from "@/hooks/useGenshinData";
import { useOfflineLock } from "@/hooks/useOfflineLock";
import { Button } from "@/components/ui/button";
import OfflineNote from "@/components/OfflineNote";
import PageShell from "@/components/PageShell";
import RequireAuth from "@/components/RequireAuth";
import ChangePassword from "@/components/ChangePassword";
import ChangePicture from "@/components/ChangePicture";
import ChangeUsername from "@/components/ChangeUsername";
import DeleteData from "@/components/DeleteData";
import ProfileEmail from "@/components/ProfileEmail";
import PublicProfileRow from "@/components/PublicProfileRow";
import { DetailRow, DetailRows } from "@/components/DetailRows";
import { formatUploadTime } from "@/lib/utils";

export default function ProfilePage() {
  return (
    <RequireAuth skeleton="rows">
      <Profile />
    </RequireAuth>
  );
}

function Profile() {
  const { user, createdAt } = useAuth();
  const { lastUploadedAt } = useGenshinData();
  const lock = useOfflineLock();
  const joined = createdAt ? new Date(createdAt) : null;

  return (
    <PageShell title="Profile" panel="none">
      {/* Same width and margins as PageShell's own panel, with Delete data as a panel of its own. */}
      <div className="mx-auto w-full max-w-page space-y-6 py-4 sm:px-5 sm:py-6 lg:px-[30px]">
      <div className="overflow-hidden border-y border-line bg-card sm:border">
      <DetailRows>
        <DetailRow label="Picture">
          <ChangePicture lock={lock} />
        </DetailRow>
        <DetailRow label="Username">
          <ChangeUsername lock={lock} />
        </DetailRow>
        <DetailRow label="Public profile" className="sm:!items-start">
          <PublicProfileRow lock={lock} />
        </DetailRow>
        <DetailRow label="Email">
          <ProfileEmail email={user?.email} />
        </DetailRow>
        <DetailRow label="Joined">
          {joined && !Number.isNaN(joined.getTime())
            ? joined.toLocaleDateString(undefined, { dateStyle: "medium" })
            : "—"}
        </DetailRow>
        <DetailRow label="Password">
          <ChangePassword lock={lock} />
        </DetailRow>
        <DetailRow label="Last upload">
          <span className="flex flex-wrap items-baseline gap-x-4">
            <span>{lastUploadedAt ? formatUploadTime(lastUploadedAt) : "Nothing uploaded yet"}</span>
            {/* The negative margin keeps a 44 px tap area without making the row taller. */}
            <Link
              href="/genshin"
              className="-my-3 inline-flex min-h-11 items-center font-bold text-gold underline-offset-2 hover:underline"
            >
              {lastUploadedAt ? "Upload new export" : "Upload your first export"}
            </Link>
          </span>
        </DetailRow>
      </DetailRows>
      {lock.offline && (
        <div className="border-t border-line/45 px-4 py-3 sm:px-6">
          <OfflineNote lock={lock} className="mt-0" />
        </div>
      )}
      <div className="border-t border-line px-4 py-4 sm:px-6">
        <Button asChild variant="outline">
          <Link href="/dashboard">Back to your games</Link>
        </Button>
      </div>
      </div>
      <DeleteData />
      </div>
    </PageShell>
  );
}
