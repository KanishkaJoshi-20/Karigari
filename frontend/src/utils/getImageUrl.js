import { apiOrigin } from "../api/apiOrigin";
import { productPhoto } from "./productPhoto.js";

export const getImageUrl = value => productPhoto(value, apiOrigin);
