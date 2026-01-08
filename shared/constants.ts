// India-focused project categories
export const PROJECT_CATEGORIES = [
  "Tech",
  "D2C Brands",
  "Film",
  "Art",
  "Social",
  "Games",
  "Rural Tech",
  "Student Startups",
  "Climate & Sustainability",
  "Music",
  "Food",
] as const;

export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];

// Indian States and Union Territories
export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
] as const;

export type IndianState = (typeof INDIAN_STATES)[number];

// Format currency in INR
export function formatINR(amount: number | string): string {
  const num = typeof amount === "string" ? Number(amount) : amount;
  return `₹${num.toLocaleString("en-IN")}`;
}
