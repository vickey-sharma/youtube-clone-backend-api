import mongoose, { isValidObjectId } from "mongoose";
import { Like } from "../models/like.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const toggleVideoLike = asyncHandler(async (req, res) => {
  const { videoId } = req.params;

  //TODO: toggle like on video
  //check videoId is valid or not - throw error
  //get userId
  //check if like already exists -exist=del, else add
  if (!videoId) {
    throw new ApiError(400, "Missing videoId");
  }
  if (!mongoose.isValidObjectId(videoId)) {
    throw new ApiError(400, "Invalid videoId");
  }
  const userId = req.user?._id;
  if (!userId || !mongoose.isValidObjectId(userId)) {
    throw new ApiError(400, "Invalid userId");
  }

  const isLiked = await Like.findOne({
    video: videoId,
    likedBy: userId,
  });
  console.log("isLiked value is : ", isLiked);

  let liked;

  if (isLiked) {
    const unlikeVideo = await Like.deleteOne({
      video: videoId,
      likedBy: userId,
    });
    console.log("Unlike video is ", unlikeVideo);
    // liked = unlikeVideo;
    if (unlikeVideo.deletedCount === 0) {
      throw new ApiError(500, "Error while Unliking video");
    }
  } else {
    liked = await Like.create({
      video: videoId,
      likedBy: userId,
    });
    // liked = await Like.findById(like)
    if (!liked) {
      throw new ApiError(500, "likedVideo failed please try again !!!");
    }
    console.log("likedVideo is : ", liked);
  }
  if (liked) {
    console.log("Video liked successfully & liked Status is: ", liked);
  } else {
    console.log("Video UNliked successfully & liked Status is: ", liked);
  }

  return res
    .status(200)
    .json(
      new ApiResponse(200, liked ? true : false, "Liked toggled successfuly")
    );
});

const toggleCommentLike = asyncHandler(async (req, res) => {
  const { commentId } = req.params;
  //TODO: toggle like on comment

  if (!commentId) {
    throw new ApiError(400, "Missing commentId");
  }
  if (!isValidObjectId(commentId)) {
    throw new ApiError(400, "Invalid commentId");
  }

  const userId = req.user?._id;
  if (!userId || !mongoose.isValidObjectId(userId)) {
    throw new ApiError(400, "Invalid userId");
  }

  const isCommentLiked = await Like.findOne({
    comment: commentId,
    likedBy: userId,
  });
  console.log("isCommentLiked data is : ", isCommentLiked);

  let commentLiked;
  if (isCommentLiked) {
    const deleteCommentLiked = await Like.deleteOne({
      comment: commentId,
      likedBy: userId,
    });
    console.log("deleteCommentLiked is ", deleteCommentLiked);

    if (deleteCommentLiked.deletedCount === 0) {
      throw new ApiError(500, "Error while Unliking Comment");
    }

    commentLiked = false;
  } else {
    const comment = await Like.create({
      comment: commentId,
      likedBy: userId,
    });

    if (!comment) {
      throw new ApiError(500, "Error while liking Comment");
    }
    commentLiked = true;
  }

  if (commentLiked === false) {
    console.log("comment deleted successfully");
  } else {
    console.log("comment updated is : ", commentLiked);
  }

  return res
    .status(200)
    .json(new ApiResponse(200, commentLiked, "Comment togggled successfully"));
});

const toggleTweetLike = asyncHandler(async (req, res) => {
  const { tweetId } = req.params;
  //TODO: toggle like on tweet
  if (!tweetId) {
    throw new ApiError(400, "TweetId missing");
  }
  if (!isValidObjectId(tweetId)) {
    throw new ApiError(400, "Invalid TweetId");
  }

  const userId = req.user?._id;
  if (!userId) {
    throw new ApiError(400, "userId missing");
  }
  if (!isValidObjectId(userId)) {
    throw new ApiError(400, "Invalid userId");
  }

  const isTweetLiked = await Like.findOne({
    tweet: tweetId,
    likedBy: userId,
  });
  console.log("isTweetLiked result is: ", isTweetLiked);

  let tweetLiked;

  if (isTweetLiked) {
    const deleteTweetLiked = await Like.deleteOne({
      tweet: tweetId,
      likedBy: userId,
    });
    if (deleteTweetLiked.deletedCount === 0) {
      throw new ApiError(500, "Error while Unliking tweet");
    }

    console.log("deleteTweetLiked is: ", deleteTweetLiked);

    tweetLiked = false;
  } else {
    const createTweetLiked = await Like.create({
      tweet: tweetId,
      likedBy: userId,
    });

    if (!createTweetLiked) {
      throw new ApiError(500, "Error while liking Tweet");
    }
    console.log("createTweetLiked is : ", createTweetLiked);
    tweetLiked = true;
  }

  return res
    .status(200)
    .json(new ApiResponse(200, tweetLiked, "Tweet Like toggled successfully"));
});

const getLikedVideos = asyncHandler(async (req, res) => {
  //TODO: get all liked videos
  const { page = 1, limit = 10 } = req.query;
  const pageNumber = Number(page);
  const limitNumber = Number(limit);
  const skip = (pageNumber - 1) * limitNumber;

  const userId = req.user?._id;
  if (!userId || !isValidObjectId(userId)) {
    throw new ApiError(400, "Invalid or missing userId");
  }

  const likedVideosAggregation = await Like.aggregate([
    {
      $match: {
        likedBy: userId,
        video: { $exists: true, $ne: null },
      },
    },
    {
      $lookup: {
        from: "videos",
        localField: "video",
        foreignField: "_id",
        as: "video",
        pipeline: [
          {
            $project: {
              videoFile: 1,
              thumbnail: 1,
              title: 1,
              duration: 1,
              views: 1,
              owner: 1,
              createdAt: 1,
            },
          },
        ],
      },
    },
    {
      $unwind: "$video",
    },
    {
      $replaceRoot: {
        newRoot: "$video",
      },
    },
    {
      $sort: { createdAt: -1 },
    },
    {
      $facet: {
        videos: [{ $skip: skip }, { $limit: limitNumber }],
        totalCount: [{ $count: "count" }],
      },
    },
  ]);

  // if(!likedVideosAggregation){
  //     throw new ApiError(400, "Error while fetching liked videos")
  // }
  console.log("liked videos is : ", likedVideosAggregation);

  const likedVideos = likedVideosAggregation[0].videos;
  const totalLikedVideos = likedVideosAggregation[0].totalCount[0]?.count || 0;
  const totalPages = Math.ceil(totalLikedVideos / limitNumber);
  console.log(`likedVideos is : ${likedVideos} || totalLikedVideos is ${totalLikedVideos} || totalPages is ${totalPages}`)

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        likedVideos,
        pagination: {
          totalLikedVideos,
          totalPages,
          currentPage: pageNumber,
          limit: limitNumber,
          hasNextPage: pageNumber < totalPages,
          hasPrevPage: pageNumber > 1,
        },
      },
      "Liked videos fetched successfully"
    )
  );
});

export { toggleCommentLike, toggleTweetLike, toggleVideoLike, getLikedVideos };
