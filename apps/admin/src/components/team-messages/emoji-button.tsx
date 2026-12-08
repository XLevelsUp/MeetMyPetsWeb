"use client";

import { SmilePlus } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { copy } from "@/config/admin";

const t = copy.teamMessages.composer.emoji;

// A broad set for pet-community messages, grouped; any other emoji can still be typed or pasted.
const GROUPS: { key: keyof typeof t.groups; icon: string; emoji: string[] }[] = [
  {
    key: "smileys",
    icon: "😊",
    emoji: [
      "😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "🙂", "😉", "😍", "🥰", "😘", "😋", "😎",
      "🤩", "🥳", "🤗", "🤔", "😇", "🙃", "😌", "😴", "🥹", "😢", "😭", "😮", "😲", "😬", "🙏", "👋",
      "👍", "👏", "🙌", "💪", "🤝", "👌", "✌️", "🤞", "👉", "👇", "☝️", "🫶",
    ],
  },
  {
    key: "pets",
    icon: "🐾",
    emoji: [
      "🐾", "🐶", "🐕", "🦮", "🐕‍🦺", "🐩", "🐱", "🐈", "🐈‍⬛", "🐰", "🐇", "🐹", "🐭", "🐁", "🐀", "🐿️",
      "🦔", "🐦", "🦜", "🐤", "🐥", "🐣", "🕊️", "🦆", "🐠", "🐟", "🐡", "🐢", "🦎", "🐍", "🐴", "🐎",
      "🐄", "🐐", "🐑", "🐖", "🐓", "🦙", "🦴", "🐻", "🐼", "🦊", "🦁", "🐯",
    ],
  },
  {
    key: "celebrate",
    icon: "🎉",
    emoji: ["🎉", "🎊", "🎂", "🍰", "🧁", "🥳", "🎁", "🎈", "🎀", "✨", "🌟", "⭐", "💫", "🏆", "🥇", "🎖️", "🎯", "🎆", "🎇", "🪅"],
  },
  {
    key: "love",
    icon: "❤️",
    emoji: [
      "❤️", "🧡", "💛", "💚", "💙", "💜", "🤎", "🖤", "🤍", "💕", "💞", "💓", "💗", "💖", "💘", "💝",
      "❣️", "💌", "🫶", "🥰",
    ],
  },
  {
    key: "care",
    icon: "🩺",
    emoji: [
      "💉", "🩺", "💊", "🩹", "🏥", "🧑‍⚕️", "🌡️", "🧼", "🛁", "🪮", "✂️", "🦷", "🍼", "🧸", "🛏️", "🏠",
      "🚑", "🆘",
    ],
  },
  {
    key: "food",
    icon: "🍖",
    emoji: ["🍖", "🍗", "🥩", "🐟", "🥕", "🥦", "🍎", "🍌", "🥚", "🧀", "🥛", "💧", "🍪", "🥣", "🍽️", "🫘"],
  },
  {
    key: "outdoors",
    icon: "🌳",
    emoji: [
      "☀️", "🌤️", "⛅", "🌧️", "⛈️", "❄️", "🌈", "🌙", "🌳", "🌲", "🌸", "🌻", "🌼", "🍂", "🌊", "🏞️",
      "🏕️", "🚶", "🏃", "⚽", "🎾", "🥏", "🚗", "✈️",
    ],
  },
  {
    key: "symbols",
    icon: "✅",
    emoji: [
      "✅", "☑️", "✔️", "❌", "⚠️", "❗", "❓", "💯", "🔔", "📣", "📢", "📌", "📍", "📅", "⏰", "⏳",
      "📸", "🎥", "📋", "📝", "🔗", "📱", "💬", "🆕", "🆓", "🔥", "👉", "➡️", "⬇️", "🔝",
    ],
  },
];

// Inserts at the cursor in the message box; the menu stays open so several can be added.
export function EmojiButton({ onPick, disabled }: { onPick: (emoji: string) => void; disabled?: boolean }) {
  const sections = useRef<Record<string, HTMLDivElement | null>>({});

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button type="button" variant="outline" size="sm" disabled={disabled} aria-label={t.label}>
            <SmilePlus className="mr-1 size-4" aria-hidden="true" />
            {t.button}
          </Button>
        }
      />
      <DropdownMenuContent align="start" className="w-80 p-0">
        {/* Category tabs jump to their section; they never insert anything. */}
        <div className="flex gap-0.5 border-b bg-muted/40 p-1">
          {GROUPS.map((group) => (
            <button
              key={group.key}
              type="button"
              title={t.groups[group.key]}
              aria-label={t.groups[group.key]}
              onClick={() => sections.current[group.key]?.scrollIntoView({ block: "start", behavior: "smooth" })}
              className="grid size-8 place-items-center rounded-md text-base hover:bg-background"
            >
              {group.icon}
            </button>
          ))}
        </div>
        <div className="max-h-72 overflow-y-auto p-2">
          {GROUPS.map((group) => (
            <div
              key={group.key}
              ref={(node) => {
                sections.current[group.key] = node;
              }}
              className="scroll-mt-1"
            >
              <p className="px-1 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">{t.groups[group.key]}</p>
              <div className="grid grid-cols-8 gap-0.5">
                {group.emoji.map((emoji) => (
                  <DropdownMenuItem
                    key={emoji}
                    closeOnClick={false}
                    aria-label={emoji}
                    onClick={() => onPick(emoji)}
                    className="justify-center p-1 text-xl leading-none"
                  >
                    {emoji}
                  </DropdownMenuItem>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="border-t px-3 py-2 text-[11px] text-muted-foreground">{t.more}</p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
