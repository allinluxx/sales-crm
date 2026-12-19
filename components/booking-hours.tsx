import { saveAvailability } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { DAYS } from "@/lib/calcom";
import type { hours } from "@/lib/calendars";

/** The weekly hours people can book you, kept in Cal.com. */
export function BookingHours({ week }: { week: Awaited<ReturnType<typeof hours>> }) {
  return (
    <>
      {!week && (
        <p className="card text-sm">Connect Cal.com above to see and change your weekly hours.</p>
      )}

      {week && (
        <section className="card space-y-3 text-sm">
          <h2 className="font-semibold">Weekly hours · {week.schedule.name}</h2>
          <p className="text-muted">
            {week.practice ? "Made-up hours. Saving changes nothing outside the CRM." : "Saving changes your real Cal.com availability."} Times are {week.schedule.timeZone}. Leave a day empty to be unavailable.
          </p>
          {/* The key redraws the form with what was saved. */}
          <form key={JSON.stringify(week.schedule.availability)} action={saveAvailability} className="space-y-2">
            <input type="hidden" name="schedule" value={week.schedule.id} />
            {DAYS.map((day) => {
              const set = week.schedule.availability.filter((r) => r.days.includes(day)).sort((a, b) => a.startTime.localeCompare(b.startTime));
              // Room for a second stretch, such as after lunch, and never fewer than are saved.
              const slots = Array.from({ length: Math.max(2, set.length) }, (_, i) => set[i]);
              return (
                <fieldset key={day} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-2">
                  <legend className="sr-only">{day}</legend>
                  <span aria-hidden className="w-24 font-medium">{day}</span>
                  {slots.map((r, i) => (
                    <span key={i} className="flex items-center gap-2">
                      <input type="time" name={`${day}-start`} defaultValue={r?.startTime.slice(0, 5) ?? ""} aria-label={`${day} from ${i + 1}`} className="field py-1" />
                      <span className="text-muted">to</span>
                      <input type="time" name={`${day}-end`} defaultValue={r?.endTime.slice(0, 5) ?? ""} aria-label={`${day} to ${i + 1}`} className="field py-1" />
                    </span>
                  ))}
                </fieldset>
              );
            })}
            <Button>Save availability</Button>
          </form>
        </section>
      )}
    </>
  );
}
