"use client";

import Image from "next/image";
import CharacterAvatar from "@/components/CharacterAvatar";
import { useAuth } from "@/contexts/AuthContext";

/** Renders an uploaded image, character portrait, or initial for any account or public profile. */
export function AvatarPicture({
  size,
  username,
  avatar,
  avatarImage,
}: {
  size: number;
  username?: string | null;
  avatar?: string | null;
  avatarImage?: string | null;
}) {
  if (avatarImage) {
    return (
      <Image
        src={avatarImage}
        alt=""
        width={size}
        height={size}
        unoptimized
        className="shrink-0 rounded-full object-cover"
      />
    );
  }
  if (avatar) return <CharacterAvatar characterKey={avatar} size={size} />;
  const letter = (username || "?").charAt(0).toUpperCase();
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.45) }}
      className="inline-flex shrink-0 items-center justify-center rounded-full border border-rail-gold bg-rail-line font-semibold text-rail-foreground"
    >
      {letter}
    </span>
  );
}

/** The account's uploaded image or chosen character, or the first letter of its name. */
export default function ProfilePicture({ size }: { size: number }) {
  const { user, username, avatar, avatarImage } = useAuth();
  return <AvatarPicture size={size} username={username || user?.email} avatar={avatar} avatarImage={avatarImage} />;
}
