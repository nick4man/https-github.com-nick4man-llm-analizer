
export interface DocumentAnalysis {
  id: number;
  title: string;
  classification: string;
  summary: string;
  icon: string; // SVG path data
  tagColor: string; // Tailwind CSS classes for the tag
  iconBgColor: string; // Tailwind CSS class for icon background
  iconTextColor: string; // Tailwind CSS class for icon color
}
