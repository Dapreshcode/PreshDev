export interface Country {
  name: string;
  code: string;
  dialCode: string;
}

export const COUNTRIES: Country[] = [
  {
    name: "Nigeria",
    code: "NG",
    dialCode: "+234",
  },
  {
    name: "Ghana",
    code: "GH",
    dialCode: "+233",
  },
  {
    name: "South Africa",
    code: "ZA",
    dialCode: "+27",
  },
  {
    name: "United Kingdom",
    code: "GB",
    dialCode: "+44",
  },
  {
    name: "United States",
    code: "US",
    dialCode: "+1",
  },
  {
    name: "Canada",
    code: "CA",
    dialCode: "+1",
  },
];