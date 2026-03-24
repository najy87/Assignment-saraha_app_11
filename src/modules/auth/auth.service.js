import {
  BadRequestException,
  compare,
  ConflictException,
  encryption,
  generateTokens,
  hash,
  sendEmail,
  SYS_MASSEGE,
  SYS_ROLE,
} from "../../common/index.js";
import { userRepository } from "../../DB/index.js";
import { redisClinet } from "../../DB/redis.connection.js";
import { checkUserExist, createUser } from "../user/user.service.js";
import { OAuth2Client } from "google-auth-library";

export const sendOtp = async (body) => {
  const { email } = body;
  // otp valid?
  const otpDoc = await redisClinet.exists(`${email}:otp`);
  if (otpDoc) throw new BadRequestException("your otp is still valid");
  // // create otp
  const otp = Math.floor(100000 + Math.random() * 900000);
  // // save otp into database
  // await otpRepository.create({
  //   email,
  //   otp,
  //   exppiresAt: Date.now() + 1 * 60 * 1000,
  // });

  await redisClinet.set(`${email}:otp`, otp, { EX: 1 * 60 });

  // send email
  await sendEmail({
    to: email,
    subject: "verify your account",
    html: `<p>your otp to verify your account is ${otp}</p>`,
  });
};

export const signup = async (body) => {
  // applly validation >> schema vs data (body - params)
  // prepare data
  const { email, phoneNumber } = body;
  const userExist = await checkUserExist({
    $or: [
      { email: { $eq: email, $exists: true, $ne: null } },
      { phoneNumber: { $eq: phoneNumber, $exists: true, $ne: null } },
    ],
  });

  // fail case >> user exist
  if (userExist) throw new ConflictException(SYS_MASSEGE.user.alreadyExist);
  body.role = SYS_ROLE.user;

  // hash password
  body.password = await hash(body.password);
  // body.repassword = await hash(body.repassword);

  if (body.phoneNumber) {
    body.phoneNumber = encryption(phoneNumber);
  }
  // send otp
  await sendOtp({ email });

  await redisClinet.set(email, JSON.stringify(body), { EX: 1 * 24 * 60 * 60 });
  // create user in database
  // return await createUser(body);
};

export const login = async (body) => {
  // get data from request
  const { email, password } = body;

  // check user exist
  const userExist = await checkUserExist({
    email: { $eq: email, $exists: true, $ne: null },
  });

  // check password
  const match = await compare(password, userExist?.password || "fd");

  // fail case >> user not exist
  if (!userExist) throw new BadRequestException("invalid credentials");

  if (!match) throw new BadRequestException("invalid credentials");

  // const userData = JSON.parse(JSON.stringify(userExist)); // >> deep copy
  // generate token

  const { accesToken, refreshToken } = generateTokens({
    sub: userExist._id,
    role: userExist.role,
  });
  userExist.password = undefined;
  return { accesToken, refreshToken };
  // delete userData.password;
};

export const verifyAccount = async (body) => {
  const { otp, email } = body;

  const otpDoc = await redisClinet.get(`${email}:otp`);
  if (!otpDoc) throw new BadRequestException("expired otp!");
  if (otp != otpDoc) {
    // otpDoc.attempts += 1;
    // if (otpDoc.attempts > 3) {
    //   await otpRepository.deleteOne({ _id: otpDoc._id });
    //   throw new BadRequestException("too many tries");
    // }
    // await otpDoc.save();
    throw new BadRequestException("invalid otp!");
  }

  // update user verify
  // await userRepository.update({ email }, { isEmailverified: true });
  let data = await redisClinet.get(email);

  await userRepository.create(JSON.parse(data));
  await redisClinet.del(email);
  await redisClinet.del(`${email}:otp`);
  return true;
};

export const logoutFromAllDevices = async (user) => {
  await userRepository.update(
    { _id: user._id },
    { credantialUpdatedAt: Date.now() },
  );
  return true;
};

export const logout = async (tokenPayload) => {
  // await tokenRepository.create({
  //   token: tokenPayload.jti,
  //   userId: user._id,
  //   expiresAt: tokenPayload.exp * 1000,
  // });
  await redisClinet.set(`bl_${tokenPayload.jti}`, tokenPayload.jti, {
    EX: Math.floor(
      (new Date(tokenPayload.exp * 1000).getTime() - Date.now()) / 1000,
    ),
  });
};

async function googleVerifyToken(idToken) {
  const client = new OAuth2Client("clientId");
  const ticket = await client.verifyIdToken({ idToken });
  ticket.getPayload();
  return ticket;
}

export const loginWithGoogle = async (idToken) => {
  // verify token with google
  const payload = await googleVerifyToken(idToken);

  if (payload.email_verified == false) {
    throw new BadRequestException("refused email from google");
  }

  // check user exist
  const user = await userRepository.getOne({ email: payload.email });

  // new user >> create user
  if (!user) {
    const createdUser = await userRepository.create({
      email: payload.email,
      profilePic: payload.profilePicture,
      userName: payload.name,
      isEmailverified: true,
      provider: "google",
    });

    // create tokens >> {access token , refresh token}
    return generateTokens({
      sub: createUser._id,
      role: createUser.role,
      provider: createUser.provider,
    });
  }

  // create tokens >> {access token , refresh token}
  return generateTokens({
    sub: user._id,
    role: user.role,
    provider: user.provider,
  });
};
