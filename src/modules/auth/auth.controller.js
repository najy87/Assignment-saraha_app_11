import { Router } from "express";
import {
  SYS_MASSEGE,
  generateTokens,
  verifyToken,
} from "../../common/index.js";

const router = Router();
import { isAuthentcated } from "../../middlewares/authentcation.middleware.js";
import { loginSchema, signupSchema } from "./auth.validation.js";
import { isValid } from "../../middlewares/validation.middleware.js";
import { fileUpload } from "../../common/utils/multer.utils.js";
import {
  login,
  loginWithGoogle,
  logout,
  logoutFromAllDevices,
  sendOtp,
  signup,
  verifyAccount,
} from "./auth.service.js";

router.post(
  "/signup",
  fileUpload().none(), // parsing >> form-data  , inforce non-file
  isValid(signupSchema),
  async (req, res, next) => {
    const createdUser = await signup(req.body);
    return res.status(201).json({
      massege: SYS_MASSEGE.user.created,
      success: true,
      data: { createdUser },
    });
  },
);

router.post(
  "/login",
  fileUpload().none(),
  isValid(loginSchema),
  async (req, res, next) => {
    const { accesToken, refreshToken } = await login(req.body);
    // send response
    return res.status(200).json({
      massege: "login successfully",
      success: true,
      data: { accesToken, refreshToken },
    });
  },
);

router.get("/refresh-token", (req, res, next) => {
  // get new refresh token
  // req >> headres
  const { authorization } = req.headers; // refresh token
  // check token validation
  const payload = verifyToken(authorization, "fjdsgiuegegiesg"); // valid / expired
  console.log({ "payload from refresh": payload });

  delete payload.iat;
  delete payload.exp;

  const { accesToken, refreshToken } = generateTokens(payload);

  return res.status(200).json({
    massege: "token redfreshed successfully",
    success: true,
    data: { accesToken, refreshToken },
  });
});

router.patch("/verify-account", async (req, res, next) => {
  await verifyAccount(req.body);
  res
    .status(200)
    .json({ massege: "email verifed successfully", success: true });
});

router.post("/send-otp", async (req, res, nest) => {
  await sendOtp(req.body);
  res.status(200).json({ massege: "otp send successfully", success: true });
});

router.patch(
  "/logout-from-all-devices",
  isAuthentcated,
  async (req, res, next) => {
    await logoutFromAllDevices(req.user);
    return res
      .status(200)
      .json({ massege: "logout from all devices", success: true });
  },
);

router.post("/logout", isAuthentcated, async (req, res, next) => {
  await logout(req.payload, req.user);
  return res
    .status(200)
    .json({ massege: "logout successfully", success: true });
});

router.post("/login-with-google", async (req, res, next) => {
  const { idToken } = req.body;
  const { accesToken, refreshToken } = await loginWithGoogle(idToken);
  return res
    .status(200)
    .json({
      massege: "login successfully",
      success: true,
      data: { accesToken, refreshToken },
    });
});
export default router;