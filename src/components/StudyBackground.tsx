import {
  Award,
  BookOpen,
  Calculator,
  Compass,
  GraduationCap,
  Lightbulb,
  NotebookPen,
  Pencil,
  Ruler,
} from 'lucide-react';

const STUDY_ICONS = [
  BookOpen,
  GraduationCap,
  Pencil,
  Calculator,
  NotebookPen,
  Compass,
  Ruler,
  Lightbulb,
  Award,
];

const ROTATIONS = ['-rotate-12', 'rotate-6', 'rotate-12', '-rotate-6', 'rotate-3', '-rotate-3'];

/**
 * Subtle, low-opacity study icon backdrop that fills empty background space
 * without reducing text contrast or blocking taps.
 */
export function StudyBackground() {
  const cells = Array.from({ length: 48 }, (_, idx) => {
    const Icon = STUDY_ICONS[idx % STUDY_ICONS.length];
    const rotation = ROTATIONS[idx % ROTATIONS.length];
    const offset = idx % 2 === 1 ? 'translate-y-4' : '';
    return { idx, Icon, rotation, offset };
  });

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      <div className="grid h-full w-full grid-cols-4 gap-10 p-6 opacity-[0.05] sm:grid-cols-6 md:grid-cols-8 dark:opacity-[0.045]">
        {cells.map(({ idx, Icon, rotation, offset }) => (
          <div key={idx} className={`flex items-center justify-center ${offset}`}>
            <Icon className={`h-8 w-8 text-[var(--text-primary)] ${rotation}`} strokeWidth={1.4} />
          </div>
        ))}
      </div>
    </div>
  );
}
