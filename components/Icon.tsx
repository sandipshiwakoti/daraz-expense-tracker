import { flagUrl, iconUrl, type IconName } from '@/lib/assets';
import type { Region } from '@/lib/regions';

/** A decorative icon from public/icons. Screen readers skip it: text always says what it means. */
export function Icon({ name, size = 24, className }: { name: IconName; size?: number; className?: string }) {
  return <img src={iconUrl(name)} width={size} height={size} alt="" aria-hidden="true" draggable={false} className={className} />;
}

/** A country's flag from public/flags, beside its name (so decorative). */
export function Flag({ region, height = 14 }: { region: Region; height?: number }) {
  return <img src={flagUrl(region.id)} height={height} alt="" aria-hidden="true" draggable={false} className="flag" />;
}

/**
 * "Daraz Nepal" with its flag after the name, kept together on one line.
 * The one way a Daraz country is shown, so the flag sits in the same place everywhere.
 */
export function RegionName({ region, height = 12 }: { region: Region; height?: number }) {
  return (
    <span className="region-name">
      Daraz {region.name}
      <Flag region={region} height={height} />
    </span>
  );
}

/** The logo (public/icons/logo.svg: a receipt with rising bars on an orange tile), with the name. */
export function Brand({ tile = 40, fontSize }: { tile?: number; fontSize?: number }) {
  return (
    <div className="brand">
      <Icon name="logo" size={tile} className="brand-logo" />
      <span className="brand-name" style={fontSize ? { fontSize } : undefined}>Daraz Expense Tracker</span>
    </div>
  );
}
