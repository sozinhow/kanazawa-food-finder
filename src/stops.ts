import type { FoodStop } from "./model";

// Public landmarks serve as preview centres. GPS searches use the device fix.
export const foodStops: FoodStop[] = [
  { city: "金澤", label: "近江町市場", lat: 36.571665, lng: 136.656146 },
  { city: "金澤", label: "金澤站・百番街", lat: 36.578342, lng: 136.647983 },
  { city: "金澤", label: "兼六園旁・石川門", lat: 36.56522, lng: 136.6612 },
  { city: "金澤", label: "香林坊・片町", lat: 36.56219, lng: 136.6536 },
  { city: "金澤", label: "長町・野村家", lat: 36.564207, lng: 136.650031 },
  { city: "金澤", label: "東茶屋街", lat: 36.57263, lng: 136.666446 },
  { city: "高岡", label: "高岡站", lat: 36.741444, lng: 137.015306 },
  { city: "高岡", label: "雨晴海岸・道之驛", lat: 36.81489, lng: 137.04158 },
  { city: "富山", label: "富山站・MAROOT", lat: 36.70168, lng: 137.2136 },
  { city: "富山", label: "西町・玻璃美術館", lat: 36.688583, lng: 137.21475 },
  { city: "富山", label: "環水公園・天門橋", lat: 36.709368, lng: 137.212389 },
  { city: "白川鄉", label: "荻町・和田家", lat: 36.259905, lng: 136.907635 },
  { city: "高山", label: "三町筋古街", lat: 36.14108, lng: 137.25894 },
  { city: "高山", label: "高山陣屋・中橋", lat: 36.139631, lng: 137.257605 },
  {
    city: "高山",
    label: "高山站・濃飛巴士中心",
    lat: 36.141866,
    lng: 137.251412,
  },
  { city: "敦賀", label: "敦賀站", lat: 35.645077, lng: 136.075935 },
];
