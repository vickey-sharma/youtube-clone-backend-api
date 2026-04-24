import mongoose, { isValidObjectId } from "mongoose";
import { Video } from "../models/video.model.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import { deleteFromCloudinary } from "../utils/deleteFromCloudinary.js";
import {Like} from "../models/like.model.js"
import {Comment} from "../models/comment.model.js"

// const { Types } = require("mongoose");

const getAllVideos = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, query, sortBy, sortType, userId } = req.query;
  //TODO: get all videos based on query, sort, pagination

const filter = {
isPublished : true
};

if (userId && !mongoose.isValidObjectId(userId)) {
  throw new ApiError(400, "Invalid userId");
}
if(userId){
    filter.owner = new mongoose.Types.ObjectId(userId);
}
console.log(`UserID of owner/videos is ${userId}`)

console.log("Filter val is:", filter)

if (userId && userId === req.user?._id?.toString()) {
   delete filter.isPublished ;
}

const pageNum = Math.max(1, Number(page) || 1);
const limitNum = Math.min(50, Number(limit) || 10);

const skip = ( pageNum -1 ) * limitNum;

const trimmedQuery = query?.trim()
if (trimmedQuery) {
  const escapeRegex = (text) =>
    text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const safeQuery = escapeRegex(trimmedQuery);

  filter.$or = [
    { title: { $regex: safeQuery, $options: "i" } },
    { description: { $regex: safeQuery, $options: "i" } }
  ];
  console.log(`Query is ${safeQuery}`)
}


const sortOptions = {};
const allowedSortFields = ["views", "createdAt", "title"];
if (sortBy && allowedSortFields.includes(sortBy)) {
  sortOptions[sortBy] = sortType === "asc" ? 1 : -1;
} else {
  sortOptions.createdAt = -1;
}
console.log("Sort options are:", sortOptions)


const videos = await Video.aggregate([
  {
    $match: filter
  },
  {
    $lookup:{
      from: "users",
      localField: "owner",
      foreignField: "_id",
       pipeline: [
      {
        $project: {
          username: 1,
          avatar: 1,
          fullName: 1
        }
      }
    ],
      as: "ownerDetails" 
    }
  },
  {
    $project: {
title: 1,
description: 1,
thumbnail: 1,
views: 1,
createdAt: 1,
owner: {
  $first: "$ownerDetails"
}
    }
  },
  {
    $sort: sortOptions
  },
  {
    $skip: Number(skip)
  },
  {
    $limit: Number(limitNum)
  }
])

console.log("Total filtered videos is:", videos)

const totalVideos = await Video.countDocuments(filter);
console.log(`Total number of filtered videos is: ${totalVideos}`)

const  totalPages =  Math.ceil(totalVideos / limitNum);

return res
.status(200)
.json(new ApiResponse(200, {videos, totalVideos, page: pageNum,
  limit: limitNum, totalPages: totalPages}, "All videos fetched successfully"))
});

const publishAVideo = asyncHandler(async (req, res) => {
  // const { title, description} = req.body
  // TODO: get video, upload to cloudinary, create video

  //get data from user (title, description = body, video & thumbnail = files)
  //verify user exist or not --if not give error
  //upload on server
  //get url
  //upload on cloudinary
  //update on video db & check
  //return response

  try {
    const { title, description } = req.body;

    if ([title, description].some((field) => field?.trim() === "")) {
      throw new ApiError(400, "All fields are required");
    }

    const videoFileLocalPath = req.files?.videoFile?.[0]?.path;
    if (!videoFileLocalPath) {
      throw new ApiError(400, "videoFileLocalPath is required (multer)");
    }
    console.log("videoFileLocalPath is: ", videoFileLocalPath);

    const thumbnailLocalPath = req.files?.thumbnail?.[0]?.path;
    if (!thumbnailLocalPath) {
      throw new ApiError(400, "thumbnailLocalPath is required (multer)");
    }
    console.log("thumbnailLocalPath is: ", thumbnailLocalPath);

    const videoFile = await uploadOnCloudinary(videoFileLocalPath);
    if (!videoFile) {
      throw new ApiError(400, "videoFile file is required (cloudinary)");
    }

    const thumbnail = await uploadOnCloudinary(thumbnailLocalPath);
    if (!thumbnail) {
      throw new ApiError(400, "thumbnail file is required (cloudinary)");
    }

    const video = await Video.create({
      title,
      description,
      videoFile: videoFile.url,
      thumbnail: thumbnail.url,
      owner: req.user?._id,
      duration: videoFile.duration,
      // views,
      // isPublished,
    });

    const videoUploaded = await Video.findById(video._id);
    if (!videoUploaded) {
      throw new ApiError(500, "videoUpload failed please try again !!!");
    }
    console.log(videoUploaded);

    return res
      .status(200)
      .json(
        new ApiResponse(200, videoUploaded, "video published successfully")
      );
  } catch (error) {
    throw new ApiError(404, error.message || "Unable to publishVideo");
  }
});

const getVideoById = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  //TODO: get video by id
  if (!isValidObjectId(videoId)) {
    throw new ApiError(404, "invalid or empty VideoId");
  }
  console.log(videoId);
  const userId  = req.user._id;
  if(!userId){
     throw new ApiError(401, "User not found");
  }
  if (!isValidObjectId(userId)) {
    throw new ApiError(404, "Unauthorized access or user not found");
  }
  console.log(userId);

  const video = await Video.aggregate([
    {
      $match:  {
    _id: new mongoose.Types.ObjectId(videoId)
  }
    },
    {
      $lookup: {
        from: "likes",
        localField: "_id",
        foreignField: "video",
        as: "likes",
      },
    },
    {
      $lookup: {
        from: "comments",
        localField: "_id",
        foreignField: "video",
        as: "comments",
      },
    },
    {
      $lookup: {
        from: "subscriptions",
        localField: "_id",
        foreignField: "channel",
        as: "subscribers",
      },
    },
    {
      $lookup: {
        from: "subscriptions",
        localField: "_id",
        foreignField: "subscriber",
        as: "subscribedTo",
      },
    },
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
        likesCount: {
          $size: "$likes",
        },
        commentsCount: {
          $size: "$comments",
        },
        subscribersCount: {
          $size: "$subscribers",
        },
        channelsSubscribedToCount: {
          $size: "$subscribedTo",
        },
        owner: {
           $first: "$owner"
        },
        isLiked: {
              $cond: {
          if: {$in: [userId, "$likes.likedBy"]},   //new mongoose.Types.ObjectId(userId)
          then: true,
          else: false
        }
        },
        isSubscribed: {
        $cond: {
          if: {$in: [userId, "$subscribers.subscriber"]},
          then: true,
          else: false
        }
      }
      },
    },
  ]);

  if(!video.length){
    throw new ApiError(404, "Error while fetching video info")
  }
console.log(video);

// const videoOwnerId = video.owner._id;
const videoOwnerId = video[0].owner._id;
if(!videoOwnerId){
    throw new ApiError(401, "Video owner not found")
}
console.log(videoOwnerId)

if(userId.toString() !== videoOwnerId.toString()){
 await Video.updateOne(
    { _id: videoId },
    { $inc: { views: 1 } },
  );

  const updateWatchHistory = await User.findOneAndUpdate({ _id: userId },
  {  $addToSet: {
    watchHistory: new mongoose.Types.ObjectId(videoId)
  }
},
{returnDocument: "after"}
)
if(!updateWatchHistory){
    throw new ApiError(404, "Error while updating watch history")
}
console.log(updateWatchHistory)

}


  return res
    .status(200)
    .json(new ApiResponse(200, video, "Video fetched successfully"));
});

const updateVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    //TODO: update video details like title, description, thumbnail

    if(!isValidObjectId(videoId)){
      throw new ApiError(400, "Invalid Video Id");
    }

    const { title, description } = req.body;
    if([title, description].some(field => !field || field.trim() === "")){
      throw new ApiError(400, "All fields are required")
    }

    const userId = req.user._id;
     if(!isValidObjectId(userId)){
      throw new ApiError(400, "Invalid User Id");
    }

        const video = await Video.findById(videoId);
    if(!video){
  throw new ApiError(404, "Video not found");
}


    if(userId.toString() !== video.owner._id.toString()){
          throw new ApiError(
            400,
            "You can't edit this video as you are not the owner"
        );
    }

    const thumbnailLocalPath = req.file?.path;
let thumbnail;
let oldThumbnailCloudinaryPath;
    if(thumbnailLocalPath){
      thumbnail = await uploadOnCloudinary(thumbnailLocalPath);
      oldThumbnailCloudinaryPath = video.thumbnail;
    }
    



    const updatedVideo = await Video.findByIdAndUpdate(videoId, 
      {
        $set:{
          title,
          description,
          ...(thumbnail?.url && { thumbnail: thumbnail.url })
        }
      },
      {returnDocument: "after"}
    )

    if(!updatedVideo){
      throw new ApiError(401, "Error while updating video")
    }
    console.log(updatedVideo)
   
    if(oldThumbnailCloudinaryPath){
      try {
  await deleteFromCloudinary(oldThumbnailCloudinaryPath);
} catch {
  console.log("Thumbnail cleanup failed");
}
    }

    return res
    .status(200)
    .json(new ApiResponse(200, updatedVideo, "Video updated successfully"))

});

const deleteVideo = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  //TODO: delete video

  if (!isValidObjectId(videoId)) {
    throw new ApiError(400, "Invalid VideoId");
  }

  const video = await Video.findById(videoId);
  if (!video) {
    throw new ApiError(404, "Video not found");
  }
const userId = req.user._id;
if(userId.toString() !== video.owner._id.toString()){
throw new ApiError(404, "Unauthorized access")
}

  const videoFileUrl = video.videoFile;
  const thumbnailUrl = video.thumbnail;
  if (!videoFileUrl || !thumbnailUrl) {
    throw new ApiError(404, "videoFileUrl or thumbnailUrl not found");
  }

  const deletedVideo = await Video.findByIdAndDelete(videoId);
  if (!deletedVideo) {
    throw new ApiError(403, "Video not found");
  }

  await Comment.deleteMany({ video: videoId });
await Like.deleteMany({ video: videoId });
await User.updateMany(
  {},
  { $pull: { watchHistory: videoId } }
);
await Playlist.updateMany(
  {},
  { $pull: { videos: videoId } }
);

try {
  await deleteFromCloudinary(videoFileUrl);
  await deleteFromCloudinary(thumbnailUrl);
} catch (error) {
  console.log("Cloudinary cleanup failed");
}

  return res
    .status(200)
    .json(new ApiResponse(200, deletedVideo, "Video deleted successfully"));
});

const togglePublishStatus = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  if (!videoId) {
    throw new ApiError(404, "VideoId not found");
  }
  const videoOwner = await Video.findById(videoId);
  if(!videoOwner){
    throw new ApiError(401, "Error while fetching video owner")
  }
  const userId = req.user._id;
if(userId.toString() !== videoOwner.owner._id.toString()){
throw new ApiError(404, "Unauthorized access")
}

  const { isPublished } = req.body;

  if (typeof isPublished !== "boolean") {
    throw new ApiError(400, "isPublished field is either Invalid or Empty");
  }

  console.log(isPublished);

  const video = await Video.findByIdAndUpdate(
    videoId,
    {
      $set: {
        isPublished: isPublished,
      },
    },
    { returnDocument: "after" }
  );

  if (!video) {
    throw new ApiError(400, "Error while updating - isPublished field");
  }
  console.log(video);

  return res
    .status(200)
    .json(new ApiResponse(200, video, "Publish toggled successfully"));
});

export {
  getAllVideos,
  publishAVideo,
  getVideoById,
  updateVideo,
  deleteVideo,
  togglePublishStatus,
};

