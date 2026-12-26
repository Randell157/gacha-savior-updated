"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Pencil, Tag, X } from "lucide-react";
import OfflineNote from "@/components/OfflineNote";
import { Button } from "@/components/ui/button";
import { useGenshinData } from "@/hooks/useGenshinData";
import { useOfflineLock } from "@/hooks/useOfflineLock";
import { NOT_CONFIRMED, OFFLINE_TYPING } from "@/lib/offline";
import {
  allTags,
  NO_NOTE,
  noteOf,
  NOTE_MAX,
  presetSuggestions,
  sameTag,
  splitTags,
  TAG_MAX,
  TAGS_PER_CHARACTER,
  tagSuggestions,
  updateCharacterNote,
} from "@/lib/genshin/characterNotes";

const PANEL = "border border-line bg-card p-5 sm:p-6";
const SUGGESTIONS_SHOWN = 10;

function TagChip({ children }: { children: React.ReactNode }) {
  return (
    <li className="inline-flex items-center gap-1.5 rounded-sm border border-line bg-accent px-2 py-px text-xs font-bold text-foreground">
      <Tag className="h-3 w-3" aria-hidden />
      {children}
    </li>
  );
}

/**
 * The player's own note and tags on an owned character (design "1B" and "2A"
 * from `.mockups/notes-tags.html`): a panel under the artifacts,
 * which turns into a note box and a tag box when edited.
 */
export default function CharacterNotes({ characterKey, name }: { characterKey: string; name: string }) {
  const { data, characterNotes, setCharacterNotes } = useGenshinData();
  // Only characters in the upload count toward the tag limit and the suggestions.
  const owned = useMemo(() => new Set((data?.characters ?? []).map((c) => c.key)), [data]);
  const saved = noteOf(characterNotes, characterKey) ?? NO_NOTE;
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const openButton = useRef<HTMLButtonElement>(null);
  const noteBox = useRef<HTMLTextAreaElement>(null);
  const tagBox = useRef<HTMLInputElement>(null);
  // Where focus goes once the panel switches: into the note box, or back to the button that opened it.
  const focusNext = useRef<"note" | "button" | null>(null);
  // Which edit is open. A save that was waiting for the connection may finish after
  // it was closed and another was opened, and mustn't close that one.
  const edit = useRef(0);
  const lock = useOfflineLock();
  const id = useId();

  useEffect(() => {
    if (focusNext.current === "note") noteBox.current?.focus();
    if (focusNext.current === "button") openButton.current?.focus();
    focusNext.current = null;
  }, [editing]);

  const start = () => {
    setNote(saved.note);
    setTags(saved.tags);
    setTyped("");
    setError(null);
    setStatus("");
    setSaving(false);
    edit.current++;
    focusNext.current = "note";
    setEditing(true);
  };

  const stop = () => {
    edit.current++;
    focusNext.current = "button";
    setEditing(false);
  };

  /** The tags with what's typed (or pasted, split at commas) added, in the spelling already in use. */
  const withTyped = (raw: string) => {
    const known = allTags(characterNotes);
    const next = [...tags];
    for (const tag of splitTags(raw)) {
      if (next.some((t) => sameTag(t, tag))) continue;
      next.push(known.find((t) => sameTag(t, tag)) ?? tag);
    }
    return next;
  };

  /** Adds tags, checking the limits as they're added, not only on Save. */
  const addTag = (raw: string) => {
    const next = withTyped(raw);
    if (next.length > TAGS_PER_CHARACTER) {
      setError(`A character can have at most ${TAGS_PER_CHARACTER} tags. Remove one to add another.`);
      return;
    }
    const check = updateCharacterNote(characterNotes, characterKey, { note: "", tags: next }, owned);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setTags(next);
    setTyped("");
    setError(null);
  };

  const removeTag = (tag: string) => {
    setTags(tags.filter((t) => t !== tag));
    setError(null);
    // Cleared first, so removing the same tag twice is announced both times.
    setStatus("");
    requestAnimationFrame(() => setStatus(`Removed the tag ${tag}.`));
    tagBox.current?.focus();
  };

  const save = async () => {
    if (lock.offline) return;
    // A tag still in the box is saved too.
    const result = updateCharacterNote(characterNotes, characterKey, { note, tags: withTyped(typed) }, owned);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSaving(true);
    const mine = edit.current;
    const ok = await setCharacterNotes(result.notes);
    if (mine !== edit.current) return;
    setSaving(false);
    if (!ok) {
      setError("Your note and tags couldn't be saved. Check your connection and try again.");
      return;
    }
    setStatus("Note and tags saved.");
    stop();
  };

  const busy = saving && !lock.offline;
  const full = tags.length >= TAGS_PER_CHARACTER;
  const inUse = allTags(characterNotes, owned);
  const suggestions = editing ? tagSuggestions(inUse, tags, typed).slice(0, SUGGESTIONS_SHOWN) : [];
  // Presets you don't use yet; once a character has one, it's under Your tags instead.
  const presets = editing ? presetSuggestions(inUse, tags, typed) : [];
  const empty = !saved.note && saved.tags.length === 0;
  const headingId = `${id}-heading`;

  return (
    <section aria-labelledby={headingId} className={PANEL}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={headingId} className="section-title flex-1">
          Notes
        </h2>
        {!editing && !empty && (
          <Button ref={openButton} type="button" variant="outline" size="sm" onClick={start} {...lock.control}>
            <Pencil className="mr-1.5 h-4 w-4" aria-hidden />
            Edit<span className="sr-only"> note and tags</span>
          </Button>
        )}
      </div>

      {!editing && empty && (
        <div className="mt-3">
          <p className="text-sm text-muted-foreground">
            Add a note about {name}, such as what they still need, and tags to group them on the
            Characters page.
          </p>
          <Button ref={openButton} type="button" variant="outline" className="mt-3" onClick={start} {...lock.control}>
            Add a note or tags
          </Button>
        </div>
      )}

      {!editing && !empty && (
        <div className="mt-3">
          {saved.tags.length > 0 && (
            <ul aria-label="Tags" className="flex flex-wrap gap-1.5">
              {saved.tags.map((tag) => (
                <TagChip key={tag}>{tag}</TagChip>
              ))}
            </ul>
          )}
          {saved.note ? (
            <p className="mt-3 whitespace-pre-line break-words text-[15px] leading-relaxed text-foreground first:mt-0">
              {saved.note}
            </p>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">No note yet.</p>
          )}
        </div>
      )}

      {!editing && <OfflineNote lock={lock} />}

      {editing && (
        <div
          className="mt-3 space-y-4"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              stop();
            }
          }}
        >
          <div>
            <label htmlFor={`${id}-note`} className="mb-1 block text-sm font-medium text-foreground">
              Note
            </label>
            <textarea
              ref={noteBox}
              id={`${id}-note`}
              value={note}
              maxLength={NOTE_MAX}
              rows={3}
              onChange={(event) => setNote(event.target.value)}
              placeholder="For example: waiting on a better goblet"
              aria-describedby={`${id}-note-left`}
              className="block w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
            />
            <p id={`${id}-note-left`} className="mt-1 text-xs text-muted-foreground">
              {NOTE_MAX - note.length} characters left
            </p>
          </div>

          <div>
            <label htmlFor={`${id}-tag`} className="mb-1 block text-sm font-medium text-foreground">
              Tags
            </label>
            <div
              className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border border-input bg-background px-2 py-1.5 focus-within:ring-2 focus-within:ring-ring"
              onClick={(event) => {
                if (event.target === event.currentTarget) tagBox.current?.focus();
              }}
            >
              {tags.length > 0 && (
                <ul aria-label="Tags on this character" className="contents">
                  {tags.map((tag) => (
                    <li
                      key={tag}
                      className="inline-flex items-center gap-0.5 rounded-sm border border-line bg-accent py-px pl-2 pr-0.5 text-xs font-bold text-foreground"
                    >
                      {tag}
                      <button
                        type="button"
                        aria-label={`Remove the tag ${tag}`}
                        onClick={() => removeTag(tag)}
                        className="flex h-6 w-6 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <input
                ref={tagBox}
                id={`${id}-tag`}
                value={typed}
                maxLength={TAG_MAX}
                // Read-only rather than disabled when full, so focus stays here and Backspace still works.
                readOnly={full}
                aria-disabled={full || undefined}
                onChange={(event) => setTyped(event.target.value)}
                onKeyDown={(event) => {
                  // Enter that finishes an IME composition (Japanese, Chinese) isn't "add".
                  if (event.nativeEvent.isComposing) return;
                  if (event.key === "Enter" || event.key === ",") {
                    event.preventDefault();
                    addTag(typed);
                  } else if (event.key === "Backspace" && typed === "" && tags.length > 0) {
                    removeTag(tags[tags.length - 1]);
                  }
                }}
                placeholder={full ? "" : "Add a tag"}
                aria-describedby={`${id}-tag-help`}
                className="min-w-[8rem] flex-1 bg-transparent px-1 py-0.5 text-base text-foreground placeholder:text-muted-foreground read-only:cursor-default focus:outline-none md:text-sm"
              />
            </div>
            <p id={`${id}-tag-help`} className="mt-1 text-xs text-muted-foreground">
              {tags.length} of {TAGS_PER_CHARACTER} tags.{" "}
              {full ? "Remove one to add another." : "Press Enter to add one."}
            </p>
            {!full &&
              [
                { label: "Your tags:", rowId: `${id}-yours`, list: suggestions },
                { label: "Suggestions:", rowId: `${id}-presets`, list: presets },
              ]
                .filter(({ list }) => list.length > 0)
                .map(({ label, rowId, list }) => (
                  <div key={rowId} className="mt-2">
                    <p id={rowId} className="text-xs text-muted-foreground">
                      {label}
                    </p>
                    <ul aria-labelledby={rowId} className="mt-1 flex flex-wrap gap-1.5">
                      {list.map((tag) => (
                        <li key={tag}>
                          <button
                            type="button"
                            onClick={() => {
                              addTag(tag);
                              tagBox.current?.focus();
                            }}
                            aria-label={`Add the tag ${tag}`}
                            className="rounded-sm border border-dashed border-input px-2 py-px text-xs font-bold text-gold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            + {tag}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
          </div>

          {error && (
            <p role="alert" className="text-sm text-danger-text">
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <Button type="button" onClick={save} disabled={busy} {...lock.control}>
              {busy ? "Saving…" : "Save"}
            </Button>
            <Button type="button" variant="outline" onClick={stop} disabled={busy}>
              Cancel
            </Button>
          </div>
          <OfflineNote lock={lock}>{saving ? NOT_CONFIRMED : OFFLINE_TYPING}</OfflineNote>
        </div>
      )}

      <p role="status" className="sr-only">
        {status}
      </p>
    </section>
  );
}
