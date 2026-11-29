export interface MomentumSettingProps {
  momentum: () => number | null;
  onChange: (momentum: number) => string;
}
