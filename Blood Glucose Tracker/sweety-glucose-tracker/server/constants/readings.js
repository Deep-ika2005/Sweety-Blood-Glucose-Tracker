// The four fixed daily reading slots (order matters: it is the display order).
export const SLOTS = [
  'before_breakfast',
  'after_breakfast',
  'before_dinner',
  'after_dinner',
];

export const SLOT_LABELS = {
  before_breakfast: 'Before Breakfast',
  after_breakfast: 'After Breakfast',
  before_dinner: 'Before Dinner',
  after_dinner: 'After Dinner',
};

// Allowed glucose range in mg/dL
export const MIN_VALUE = 40;
export const MAX_VALUE = 600;

// Business rule: at most four readings per user per day
export const MAX_READINGS_PER_DAY = 4;
