import { apiOrigin } from "../api/apiOrigin";
export const getImageUrl = (imagePath) => {
  if (!imagePath || imagePath === "/uploads/sample.jpg") return "/productImg/placeholder.svg";
  
  if (imagePath.startsWith("http://")) {
    imagePath = imagePath.replace("http://", "https://");
  }

  if (imagePath.startsWith("https://")) return imagePath; // Already an absolute URL
  
  if (imagePath.startsWith("/uploads")) {
    return `${apiOrigin}${imagePath}`;
  }
  
  return imagePath;
};
