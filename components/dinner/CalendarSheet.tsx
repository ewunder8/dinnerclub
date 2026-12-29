import Sheet from "@/components/Sheet";
import { plainButton } from "@/components/styles";
import { googleCalendarUrl, openCalendarFile, outlookCalendarUrl, type CalendarEvent } from "@/lib/calendar";

export default function CalendarSheet({ event, onClose }: { event: CalendarEvent; onClose: () => void }) {
  const open = { target: "_blank", rel: "noopener noreferrer", onClick: onClose, className: plainButton };
  return (
    <Sheet title="Add to my calendar" onClose={onClose}>
      <p className="text-ink-muted -mt-2">Which one do you use?</p>
      <div className="flex flex-col gap-2">
        <a href={googleCalendarUrl(event)} {...open}>Google</a>
        <button type="button" onClick={() => { openCalendarFile(event); onClose(); }} className={plainButton}>Apple, or another app</button>
        <a href={outlookCalendarUrl(event)} {...open}>Outlook</a>
      </div>
    </Sheet>
  );
}
