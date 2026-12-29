/** Prescription layout choices shared by Settings and the first-run setup. */
export const RX_STYLES: ['classic' | 'modern' | 'minimal' | 'sidebar' | 'compact', string, string][] = [
  ['classic', 'Classic', 'The standard layout.'],
  ['modern', 'Modern', 'A solid colour band across the top and the doctor name in your colour.'],
  ['minimal', 'Minimal', 'No tinted boxes, thin grey lines. Prints well in black and white.'],
  ['sidebar', 'Sidebar', 'A narrow panel on the left with your services and the QR codes (set them in Clinic profile).'],
  ['compact', 'Compact', 'A smaller header and slightly smaller text, so more medicines fit on one page.'],
];
export const RX_COLOURS: [string, string][] = [['', 'Sky blue'], ['#0f766e', 'Teal'], ['#1e3a8a', 'Navy'], ['#9f1239', 'Maroon'], ['#15803d', 'Forest green'], ['#6d28d9', 'Purple'], ['#334155', 'Charcoal'], ['#c2410c', 'Orange']];
