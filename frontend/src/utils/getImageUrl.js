import { apiOrigin } from "../api/apiOrigin";
export const getImageUrl = (imagePath) => {
  if (!imagePath) return "https://via.placeholder.com/300";
  
  if (imagePath.startsWith("http://")) {
    imagePath = imagePath.replace("http://", "https://");
  }

  if (imagePath.startsWith("https://")) return imagePath; // Already an absolute URL
  
  if (imagePath.startsWith("/uploads")) {
    return `${apiOrigin}${imagePath}`;
  }
  
  return imagePath;
};
