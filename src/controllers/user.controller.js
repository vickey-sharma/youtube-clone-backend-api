import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { User } from "../models/user.model.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import jwt from "jsonwebtoken";
import { mongoose } from "mongoose";
import { deleteFromCloudinary } from "../utils/deleteFromCloudinary.js"

const generateAccessAndRefreshToken = async (userId) => {
  try {
    const user = await User.findById(userId);
     console.log("USER:", user);

    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    return { accessToken, refreshToken };
  } catch (error) {
     console.error("TOKEN ERROR:", error);
    throw new ApiError(
      500,
      "Something went wrong while generating refresh and access token"
    );
  }
};

const registerUser = asyncHandler(async (req, res) => {
  //get details from frontend
  //valiate details -- not empty, valid data
  //check if user already exists: username & email
  //take avatar and coverImage and upload it on cloudinary
  //check on multer & cloudinary that file has been uploaded or not
  //get & check url
  //create an object of this in DB
  //remove password & refresh token from response
  //check for user creation
  //return response

  console.log("Headers:", req.headers["content-type"]);
  console.log("BODY:", req.body);

  //   const { fullName, email, username, password } = req.body;
  //   console.log("email : " , email);

  const { username, fullName, email, password } = req.body;
  console.log("email:", email);

  if (
    [fullName, email, username, password].some((field) => field?.trim() === "")
  ) {
    throw new ApiError(400, "All fields are rquired");
  }

  const existedUser = await User.findOne({
    $or: [{ username }, { email }],
  });

  if (existedUser) {
    throw new ApiError(409, "Username or Email already exist.");
  }

  const avatarLocalPath = req.files?.avatar?.[0]?.path;

  // const coverImageLocalPath = req.files?.coverImage?.[0]?.path;
  let coverImageLocalPath;
  if (
    req.files &&
    Array.isArray(req.files.coverImage) &&
    req.files.coverImage.length > 0
  ) {
    coverImageLocalPath = req.files.coverImage[0].path;
  }

  console.log("req.files : ", req.files);
  console.log("avatarLocalPath : ", avatarLocalPath);
  console.log("coverImageLocalPaths : ", coverImageLocalPath);

  if (!avatarLocalPath) {
    throw new ApiError(400, "Avatar file is required(multer))");
  }

  const avatar = await uploadOnCloudinary(avatarLocalPath);
  console.log("avatar upload response:", avatar);
  const coverImage = await uploadOnCloudinary(coverImageLocalPath);
  // if(coverImageLocalPath){
  //  const coverImage = await uploadOnCloudinary(coverImageLocalPath)
  // }

  if (!avatar) {
    throw new ApiError(400, "Avatar file is required (cloudinary)");
  }

  const user = await User.create({
    fullName,
    avatar: avatar.url,
    coverImage: coverImage?.url || "",
    email,
    password,
    username: username.toLowerCase(),
  });

  const createdUser = await User.findById(user._id).select(
    "-password -refreshToken"
  );

  if (!createdUser) {
    throw new ApiError(500, "Something went wrong while creating the user");
  }

  console.log("Created User is :", createdUser);
  return res
    .status(201) //postman expects this
    .json(new ApiResponse(200, createdUser, "User registered successfully"));
});

const loginUser = asyncHandler(async (req, res) => {
  //TODO
  //get details from front end
  //validate the datails are in correct format and all details are there
  // search username / email in db - if not there give error
  // check password - if incorrect throw error
  //generate refresh & access token - update in  db
  //cookies -send tokens using this
  //login and redirect to the route

  const { username, email, password } = req.body;
  console.log("BODY:", req.body);

  // if (!(username || email)) {
  //   throw new ApiError(400, "Username or email is required");
  // }

    if (!username && !email) {
    throw new ApiError(400, "Username or email is required");
  }

  if (!password) {
    throw new ApiError(400, "Password is required");
  }

  const user = await User.findOne({
    $or: [{ username }, { email }],
  });

  // if(!(existedUser && password)){
  //   throw new ApiError("All fields are required")
  // }

  if (!user) {
    throw new ApiError(`User with username or email not found`);
  }

  const isPasswordValid = await user.isPasswordCorrect(password);

  if (!isPasswordValid) {
    throw new ApiError("Incorrect Password");
  }

  const { accessToken, refreshToken } = await generateAccessAndRefreshToken(user._id);
  console.log(accessToken);
  console.log(refreshToken);

  const loggedInUser = await User.findById(user._id).select(
    "-password -refreshToken"
  );

  const options = {
    http: true,
    secure: true,
  };
  console.log(options);
  console.log(`User is: ${user}`);
  console.log(`Logged In User is: ${loggedInUser}`);
  console.log("User logged in:", user.username);

  return res
    .status(200) //postman expects this
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(
      new ApiResponse(
        200,
        {
          user: loggedInUser,
          accessToken,
          refreshToken,
        },
        "User logged in successfully"
      )
    );
});

const logoutUser = asyncHandler(async (req, res) => {
  //find current user ---using auth middleware
  // you were logged in & had access token --- on basis of that database query was made --& & added req.user

  //bring user using db query
  //deleting refresh token
  //deleting cookies from server-- as it can only be deleted from server

 
 await  User.findByIdAndUpdate(req.user._id, {
    //operator of mongodb -- $set
    // $set: {
    //   refreshToken: undefined, //1this remove
    // },
    $unset: {
      refreshToken: 1, //1this remove
    },
  },
{
  // new: true  - depricated //retured responsehere  will be - new updated value of user with deted refreshtoken
    returnDocument: "after"
});

const options = {
  httpOnly: true,
  secure: true
}

return res.status(200)
.clearCookie("accessToken", options)
.clearCookie("refreshToken", options)
.json(new ApiResponse(200, {}, "User logged out successfully"))
});

const refreshAccessToken = asyncHandler(async(req, res) => {

  const incomingRefreshToken = req.cookies.refreshToken || req.body.refreshToken //web & mob

 if(!incomingRefreshToken){
  throw new ApiError(401, "unauthorized request")
   }

 try {
   const decodedToken = jwt.verify(incomingRefreshToken, process.env.REFRESH_TOKEN_SECRET)
 
   const user = await User.findById(decodedToken?._id);
 
   if(!user){
     throw new ApiError(401, "Invalid refresh Token")
   }
 
   if(incomingRefreshToken !== user?.refreshToken){
 throw new ApiError(401, "Rrefresh Token is either expired or used")
   }
   
  const { accessToken, newRefreshToken } = await generateAccessAndRefreshToken(user._id);
  console.log(accessToken);
   console.log(newRefreshToken);  //name of refreshToken has been changed to newRefreshTokena as earlier refresh token name has been used.
 
   const options = {
     httpOnly: true,
     secure: true
   }
   
   return res
   .status(200)
      .cookie("accessToken", accessToken, options)
       .cookie("refreshToken", newRefreshToken, options)
   .json( new ApiResponse(200,
     {
 accessToken, 
 refreshToken: newRefreshToken
   },
   "Access token refresh updated successfully"
 )
   )
 } catch (error) {
  throw new ApiError(401, error?.message || "Invalid refresh token")
 }

})

const changeCurrentPassword = asyncHandler(async(req, res)=>{
  try {
    const { oldPassword, newPassword, confirmNewPassword } = req.body;

    if(!(oldPassword && newPassword && confirmNewPassword)){
throw new ApiError(400, "All fields are required")
    }

    if((oldPassword === newPassword) || (newPassword !== confirmNewPassword)){
      throw new ApiError(400, "Please enter a new password")
    }

    const user = await User.findById(req.user?._id);
console.log(user)
if(!user){
  throw new ApiError(400, "User not found")
}

const isPasswordCorrect = await user.isPasswordCorrect(oldPassword)

if(!isPasswordCorrect){
   throw new ApiError(400, "Incorrect old password")
}

user.password = newPassword;
await user.save({ validateBeforeSave: false })

return res
.status(200)
.json(new ApiResponse(200, {}, "Password updated successfully"
  
)
)


  } catch (error) {
    throw new ApiError(401, "Error while updating the password")
  }
})

//OWN CODE --WORKS PROPERLY
const getCurrentUser = asyncHandler(async(req, res)=> {
  const currentUser = req.user;

  if(!currentUser){
    throw new ApiError(400, "Current user not found")
  }

  return res.status(200)
  .json(new ApiResponse(200, {currentUser}, "Current user found"))
})

//TUTORIAL CODE
// const getCurrentUser = asyncHandler(async(req, res)=> {

//   return res.status(200)
//   .json(new ApiResponse(200, req.user, "Current user fetched successfully"))
// })

const updateAccountDetails = asyncHandler(async(req, res)=> {

  const { fullName, email } = req.body;

  if(!fullName || !email){
throw new ApiError(400, "All fields are required")
  }

  const user = await User.findByIdAndUpdate(req.user?._id,
    {
      $set:{
      fullName,
      email
    }
  },
    { new: true }
  ).select("-password -refreshToken");

  if(!user){
    throw new ApiError(400, "User not found")
  }

return res
.status(200)
.json(new ApiResponse(200,
  {user}, "Account details updated successfully"
))

})

const updateUserAvatar = asyncHandler(async(req, res)=>{

  //  const avatarLocalPath = req.file?.avatar?.[0]?.path;
 const avatarLocalPath = req.file?.path;

   if(!avatarLocalPath){
    throw new ApiError(400, "Avatar file is required(multer))")
   }

   //TODO: delete old image  -assignment -delete after uploading, get the old url  and deltete - make utility fnx

   const avatar = await uploadOnCloudinary(avatarLocalPath);

   if(!avatar){
        throw new ApiError(400, "Avatar file is required (cloudinary)");
   }

   const user = await User.findByIdAndUpdate(req.user?._id, 
    {
$set: {
  avatar: avatar.url
}
    },
    // {new: true}   ///returns new instance of user
     {returnDocument: "after"}
   ).select("-password")

   return res
   .status(200)
   .json(new ApiResponse(200, {user}, "Avatar updated successfully"))
})

const updateUserCoverImage = asyncHandler(async(req, res)=>{

   const coverImageLocalPath = req.file?.path;

   if(!coverImageLocalPath){
    throw new ApiError(400, "Cover Image file is required(multer))")
   }
   const coverImage = await uploadOnCloudinary(coverImageLocalPath);

   if(!coverImage){
        throw new ApiError(400, "Cover Image file is required (cloudinary)");
   }

   const user = await User.findByIdAndUpdate(req.user?._id, 
    {
$set: {
  coverImage: coverImage.url
}
    },
    // {new: true}   ///returns new instance of user
    { returnDocument: "after" }
   ).select("-password")

   return res
   .status(200)
   .json(new ApiResponse(200, {user}, "Cover Image updated successfully"))
})

const getUserChannelProfile = asyncHandler(async(req, res)=> {
  //params for url
  const { username }= req.params;
  console.log("username for getUserChannelProfile is: ", username)

  if(!username?.trim()){
    throw new ApiError(400, "Username is missing")
  }

const channel = await User.aggregate([

  {
    $match:{
      username: username?.toLowerCase()
    },
  },

  {
    $lookup:{
      from: "subscriptions",
      localField: "_id",
      foreignField: "channel",
      as: "subscribers"
    }
  },

  {
    $lookup: {
      from: "subscriptions",
      localField: "_id",
      foreignField: "subscriber",
      as: "subscribedTo"
    }
  },

  {
    $addFields: {
      subscribersCount: {
        $size: "$subscribers"
      },
      channelsSubscribedToCount: {
        $size: "$subscribedTo"
      },
      isSubscribed: {
        $cond: {
          if: {$in: [req.user?._id, "$subscribers.subscriber"]},
          then: true,
          else: false
        }
      }
    }
  },

  // project - will not project (share) all the values , only selected values will be shared. whatever you wanna pass just add 1( you switch on the flag doing this)
  {
    $project: {
      fullName: 1,
      username: 1,
      subscribersCount: 1,
      channelsSubscribedToCount: 1,
      isSubscribed: 1,
      avatar: 1,
      coverImage: 1,
      email: 1,
    }
  },

])
console.log("Channel details are: ", channel)

if(!channel?.length) {
  throw new ApiError(404, "channel does not exist")
}

return res
.status(200)
.json(new ApiResponse(200, channel[0], ""))
// .json(new ApiResponse(200, channel, "")) -try returning the whole object also  & see what & how you recieve the whole data
})

const getWatchHistory = asyncHandler(async(req, res)=> {

  const  user = await User.aggregate([

    {
      $match: {
        _id : new mongoose.Types.ObjectId(req.user._id)
      }
    },

    {
      $lookup: {
        from: "videos",
        localField: "watchHistory",
        foreignField: "_id",
        as: "watchHistory",
        pipeline: [
          {
            $lookup: {
               from: "users",
        localField: "owner",
        foreignField: "_id",
        as: "owner",

        pipeline: [
          {
            $project: {
            fullName: 1,
            username: 1,
            avatar: 1
          }
        }
        ]
            }
          },

          {
$addFields: {
  owner: {
    $first: "$owner"
  }
}
          }
        ]
      },

    }
  ])


  return res
  .status(200)
  .json(new ApiResponse(200, user[0].watchHistory, "Watch history fetched successfully"))
  // .json(new ApiResponse(200, user, "Watch history fetched successfully")) -try doing this also in order to understand
})


export { 
  registerUser,
  loginUser,
  logoutUser,
  refreshAccessToken, 
changeCurrentPassword,
getCurrentUser,
updateAccountDetails,
updateUserAvatar,
updateUserCoverImage,
getUserChannelProfile,
getWatchHistory,

};
