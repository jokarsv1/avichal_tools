/** One page per popular unit pair ("cm to inches"). `to` converts the input; `back` reverses it. */
export interface UnitPair { slug: string; from: string; to: string; fromShort: string; toShort: string; to_: (x: number) => number; back: (x: number) => number; value: number; icon: string; table: number[]; note?: string }

const lin = (k: number) => [(x: number) => x * k, (x: number) => x / k] as const;
const pair = (slug: string, from: string, fromShort: string, to: string, toShort: string, f: readonly [(x: number) => number, (x: number) => number], value: number, icon: string, table: number[], note?: string): UnitPair =>
  ({ slug, from, to, fromShort, toShort, to_: f[0], back: f[1], value, icon, table, note });
const C2F = [(c: number) => (c * 9) / 5 + 32, (f: number) => ((f - 32) * 5) / 9] as const;
const flip = <A, B>(f: readonly [A, B]) => [f[1], f[0]] as const;

export const UNIT_PAIRS: UnitPair[] = [
  pair('cm-to-inches', 'centimetres', 'cm', 'inches', 'in', lin(1 / 2.54), 30, '📏', [1, 5, 10, 15, 20, 30, 50, 100], '1 inch is exactly 2.54 cm.'),
  pair('inches-to-cm', 'inches', 'in', 'centimetres', 'cm', lin(2.54), 6, '📏', [1, 2, 6, 12, 24, 32, 43, 55], 'Handy for TV and laptop screen sizes: a 15.6-inch laptop screen is 39.6 cm across.'),
  pair('kg-to-lbs', 'kilograms', 'kg', 'pounds', 'lb', lin(2.2046226218), 60, '⚖️', [1, 5, 10, 20, 50, 60, 70, 80, 100]),
  pair('lbs-to-kg', 'pounds', 'lb', 'kilograms', 'kg', lin(0.45359237), 150, '⚖️', [1, 10, 50, 100, 150, 180, 200, 250]),
  pair('celsius-to-fahrenheit', 'Celsius', '°C', 'Fahrenheit', '°F', C2F, 37, '🌡️', [-10, 0, 10, 20, 25, 30, 37, 40, 100], 'Body temperature is about 37 °C (98.6 °F); water boils at 100 °C (212 °F).'),
  pair('fahrenheit-to-celsius', 'Fahrenheit', '°F', 'Celsius', '°C', flip(C2F), 98.6, '🌡️', [32, 50, 68, 77, 86, 98.6, 100, 104, 212]),
  pair('km-to-miles', 'kilometres', 'km', 'miles', 'mi', lin(0.621371192), 10, '🛣️', [1, 5, 10, 21.1, 42.2, 50, 100]),
  pair('miles-to-km', 'miles', 'mi', 'kilometres', 'km', lin(1.609344), 26.2, '🛣️', [1, 3.1, 5, 10, 13.1, 26.2, 100]),
  pair('meters-to-feet', 'metres', 'm', 'feet', 'ft', lin(3.280839895), 1.75, '📐', [1, 1.5, 1.7, 2, 3, 5, 10, 100]),
  pair('feet-to-meters', 'feet', 'ft', 'metres', 'm', lin(0.3048), 10, '📐', [1, 5, 6, 10, 20, 50, 100, 1000]),
  pair('sq-ft-to-sq-m', 'square feet', 'sq ft', 'square metres', 'm²', lin(0.09290304), 1000, '🏠', [100, 500, 650, 1000, 1200, 1500, 2000], 'Flat carpet areas in India are usually quoted in square feet.'),
  pair('sq-m-to-sq-ft', 'square metres', 'm²', 'square feet', 'sq ft', lin(10.7639104), 100, '🏠', [1, 10, 50, 100, 150, 200, 500]),
  pair('gaj-to-sq-ft', 'gaj (square yards)', 'gaj', 'square feet', 'sq ft', lin(9), 100, '🏡', [50, 100, 150, 200, 250, 300, 500], '1 gaj = 1 square yard = 9 sq ft. Used for plot sizes in North India.'),
  pair('sq-ft-to-gaj', 'square feet', 'sq ft', 'gaj (square yards)', 'gaj', lin(1 / 9), 900, '🏡', [450, 900, 1350, 1800, 2700, 4500]),
  pair('acres-to-hectares', 'acres', 'ac', 'hectares', 'ha', lin(0.40468564224), 1, '🌾', [0.5, 1, 2, 2.5, 5, 10, 100]),
  pair('hectares-to-acres', 'hectares', 'ha', 'acres', 'ac', lin(2.4710538147), 1, '🌾', [0.5, 1, 2, 5, 10, 100]),
  pair('liters-to-gallons', 'litres', 'L', 'US gallons', 'gal', lin(0.26417205236), 10, '🛢️', [1, 5, 10, 20, 50, 100], 'An imperial (UK) gallon is bigger: 4.546 litres.'),
  pair('gallons-to-liters', 'US gallons', 'gal', 'litres', 'L', lin(3.785411784), 1, '🛢️', [1, 2, 5, 10, 15, 20]),
  pair('grams-to-ounces', 'grams', 'g', 'ounces', 'oz', lin(0.03527396195), 100, '🧂', [1, 10, 28.35, 50, 100, 250, 500, 1000]),
  pair('ounces-to-grams', 'ounces', 'oz', 'grams', 'g', lin(28.349523125), 8, '🧂', [1, 2, 4, 8, 12, 16, 32]),
  pair('kmph-to-mph', 'km/h', 'km/h', 'mph', 'mph', lin(0.621371192), 100, '🚗', [20, 40, 60, 80, 100, 120]),
  pair('mph-to-kmph', 'mph', 'mph', 'km/h', 'km/h', lin(1.609344), 60, '🚗', [10, 30, 50, 60, 70, 100]),
  pair('mb-to-gb', 'megabytes', 'MB', 'gigabytes', 'GB', lin(1 / 1024), 2048, '💾', [100, 512, 1024, 2048, 4096, 10240], 'Uses 1 GB = 1024 MB, the way Windows and phones count storage. Hard-drive makers use 1000.'),
  pair('gb-to-mb', 'gigabytes', 'GB', 'megabytes', 'MB', lin(1024), 1.5, '💾', [0.5, 1, 1.5, 2, 4, 8, 16]),
];
