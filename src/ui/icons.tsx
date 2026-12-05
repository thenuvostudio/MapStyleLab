/** Stroke icons (24×24 grid), drawn in the current text colour. */
function Icon({ paths }: { paths: string[] }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

export const PlusIcon = () => <Icon paths={['M12 5v14M5 12h14']} />;
export const MinusIcon = () => <Icon paths={['M5 12h14']} />;
export const MenuIcon = () => <Icon paths={['M4 6H20', 'M4 12H20', 'M4 18H20']} />;
export const SlidersIcon = () => (
  <Icon
    paths={[
      'M4 6H13', 'M19 6H20', 'M4 12H7', 'M13 12H20', 'M4 18H15', 'M21 18H20',
      'M14 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
      'M8 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
      'M16 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
    ]}
  />
);
export const EyeIcon = () => (
  <Icon paths={['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z', 'M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0']} />
);
export const EyeOffIcon = () => (
  <Icon
    paths={[
      'M9.9 5.2A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.9 3.8',
      'M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6',
      'M9.9 9.9a3 3 0 0 0 4.2 4.2',
      'M3 3L21 21',
    ]}
  />
);
/** Eyedropper: Pick from map. */
export const PickIcon = () => (
  <Icon paths={['M4 20l1-3 8.5-8.5 2 2L7 19l-3 1Z', 'M12.5 6.5l5 5', 'M15 4a2.1 2.1 0 0 1 3 0l2 2a2.1 2.1 0 0 1 0 3l-2.5 2.5-5-5Z']} />
);
