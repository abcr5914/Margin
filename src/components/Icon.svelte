<script lang="ts">
  let { name, size = 16 }: { name: string; size?: number } = $props();
  const paths: Record<string, string> = {
    sidebar: '<rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M6 3v10"/>',
    notes: '<path d="M3 4.5A1.5 1.5 0 0 1 4.5 3h7A1.5 1.5 0 0 1 13 4.5v5a1.5 1.5 0 0 1-1.5 1.5H7.2L4 13.5V11h-.5A.5.5 0 0 1 3 10.5z"/>',
    search: '<circle cx="7" cy="7" r="4"/><path d="m10 10 3.5 3.5"/>',
    edit: '<path d="M10.5 3.5l2 2L6 12l-2.8.8L4 10z"/>',
    close: '<path d="M4 4l8 8M12 4l-8 8"/>',
    chevron: '<path d="M6 4l4 4-4 4"/>',
    up: '<path d="M4 10l4-4 4 4"/>',
    down: '<path d="M4 6l4 4 4-4"/>',
    folder: '<path d="M2 5a1 1 0 0 1 1-1h3l1.5 1.5H13a1 1 0 0 1 1 1V11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z"/>',
    file: '<path d="M4 2h5l3 3v9H4z"/><path d="M9 2v3h3"/>',
    marker: '<path d="M3 13.5h10"/><path d="M5 10.5l5-5 2 2-5 5H5z"/>',
    quote: '<path d="M3.5 10V7.2C3.5 5.6 4.4 4.5 6 4.2M9 10V7.2C9 5.6 9.9 4.5 11.5 4.2"/>',
    check: '<path d="M3.5 8.5l3 3 6-6.5"/>',
    back: '<path d="M9.5 3.5L5 8l4.5 4.5"/>',
    forward: '<path d="M6.5 3.5L11 8l-4.5 4.5"/>',
  };
</script>

<svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  {@html paths[name] ?? ''}
</svg>
