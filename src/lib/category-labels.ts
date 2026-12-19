const CATEGORY_HI_MAP: Record<string, string> = {
  national: 'भारत',
  world: 'विश्व',
  politics: 'राजनीति',
  business: 'बिज़नेस',
  economy: 'अर्थव्यवस्था',
  technology: 'टेक्नोलॉजी',
  science: 'विज्ञान',
  defense: 'डिफेंस',
  sports: 'खेल',
  education: 'शिक्षा',
  jharkhand: 'झारखंड',
  transport: 'परिवहन',
  environment: 'पर्यावरण',
  health: 'स्वास्थ्य',
  infrastructure: 'इंफ्रास्ट्रक्चर',
  automobile: 'ऑटोमोबाइल',
  legal: 'कानून व कोर्ट',
  agriculture: 'कृषि',
  schemes: 'सरकारी योजना',
  religion: 'धर्म व संस्कृति',
  security: 'सुरक्षा',
  travel: 'यात्रा',
  entertainment: 'मनोरंजन',
};

export function getCategoryLabel(slug?: string | null, fallbackName?: string | null): string {
  if (slug) {
    const mapped = CATEGORY_HI_MAP[slug.toLowerCase()];
    if (mapped) return mapped;
  }
  return fallbackName?.trim() || 'समाचार';
}
