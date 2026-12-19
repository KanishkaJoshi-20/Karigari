import jwt from "jsonwebtoken";
import User from "../models/user.js";

const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    /^Bearer [^\s]+$/.test(req.headers.authorization)
  ) {
    try {
      token = req.headers.authorization.split(" ")[1];

      const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });

      req.user = await User.findById(decoded.id).select("-password");

      if (!req.user || (decoded.version ?? 0) !== (req.user.tokenVersion ?? 0)) {
        res.status(401);
        return next(new Error("Not authorized, user not found"));
      }

      return next();
    } catch {
      res.status(401);
      return next(new Error("Not authorized, token failed"));
    }
  }

  if (!token) {
    res.status(401);
    return next(new Error("Not authorized, no token"));
  }
};

const admin = (req, res, next) => {
  if (req.user && req.user.isAdmin) {
    next();
  } else {
    res.status(403);
    next(new Error("Not authorized as an admin"));
  }
};

export { protect, admin };
