export interface FlagState {
  enabled: boolean;
  value: string | number | boolean | null;
}

export type FlagMap = Record<string, FlagState>;

export interface ChemLabExperience {
  mixerEnabled: boolean;
  mixerControlsAvailable: boolean;
  hintStyle: string;
  quizEnabled: boolean;
}

export function buildChemLabExperience(
  flags: FlagMap
): ChemLabExperience {
  const mixerEnabled = flags.new_mixer?.enabled ?? false;
  const hintStyle = String(flags.hint_style?.value ?? "Guided");
  const quizEnabled = flags.quiz_mode?.enabled ?? false;

  // Fixed: enabling quiz mode must not disable mixer controls.
  const mixerControlsAvailable = mixerEnabled;

  return {
    mixerEnabled,
    mixerControlsAvailable,
    hintStyle,
    quizEnabled,
  };
}
