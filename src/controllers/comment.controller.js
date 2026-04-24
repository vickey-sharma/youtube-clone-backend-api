import mongoose, { isValidObjectId } from "mongoose";
import { Comment } from "../models/comment.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { Video } from "../models/video.model.js";

const getVideoComments = asyncHandler(async (req, res) => {
  //TODO: get all comments for a video
  const { videoId } = req.params;
  const { page = 1, limit = 10 } = req.query;
 const pageNumber = Math.max(Number(page) || 1, 1);
const limitNumber = Math.max(Number(limit) || 10, 1);
  const skip = (pageNumber - 1) * limitNumber;

  if (!videoId || !isValidObjectId(videoId)) {
    throw new ApiError(400, "Invalid or missing videoId");
  }

  const allComments = await Comment.aggregate([
    {
      $match: {
        video: new mongoose.Types.ObjectId(videoId),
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
              username: 1,
              fullName: 1,
              avatar: 1             
            },
          },
        ],
      },
    },
    {
        $unwind: "$owner"
    },
    {
        $project: {
            content: 1,
            createdAt: 1,
            updatedAt: 1,
             owner : 1,
        }
    },
    {
        $sort: {
            createdAt: -1
        }
    },
    {
        $skip: skip
    },
    {
        $limit : limitNumber
    }
  ]);

//   if(allComments.length === 0){
//     throw new ApiError(400, "Error while fetching all the comments")
//   }
console.log(allComments)

const totalComments = await Comment.countDocuments({
  video: new mongoose.Types.ObjectId(videoId),
});

  return res
  .status(200)
  .json(new ApiResponse(200, {
  comments: allComments,
  page: pageNumber,
  limit: limitNumber,
  totalComments,
  totalPages: Math.ceil(totalComments / limitNumber),
}, "All comments fetched successfully"))
});

const addComment = asyncHandler(async (req, res) => {
  // TODO: add a comment to a video
  const { comment } = req.body;
  const { videoId } = req.params;
  const userId = req.user?._id;

  if (!comment || !comment.trim()) {
  throw new ApiError(400, "Invalid or empty comment");
}

 const trimmedComment = comment.trim();

  if(!videoId || !isValidObjectId(videoId)){
    throw new ApiError(400, "Invalid videoId")
  }
const videoExists = await Video.exists({ _id: videoId });

if (!videoExists) {
  throw new ApiError(404, "Video not found");
}

  if(!userId || !isValidObjectId(userId)){
throw new ApiError(401, "Unauthorized user")
  }

  const createComment = await Comment.create({
    content: trimmedComment,
    video: videoId,
    owner: userId
  })

  if(!createComment){
    throw new ApiError(400, "Error while adding comment")
  }
  console.log("create comment is : ", createComment, createComment.content)

  return res
  .status(201)
  .json(new ApiResponse(201, {comment: createComment}, "Comment added successfully"))
});

const updateComment = asyncHandler(async (req, res) => {
  // TODO: update a comment
  const { comment } = req.body;
   const { commentId } = req.params;
  const userId = req.user?._id;
    if (!comment || !comment.trim()) {
  throw new ApiError(400, "Invalid or empty comment");
}

 const trimmedComment = comment.trim();

  if(!commentId || !isValidObjectId(commentId)){
    throw new ApiError(400, "Invalid commentId")
  }

  if(!userId || !isValidObjectId(userId)){
throw new ApiError(401, "Unauthorized user")
  }

  const oldCommentDoc = await Comment.findById(commentId);
  if (!oldCommentDoc) {
  throw new ApiError(404, "Comment not found");
}

if (trimmedComment === oldCommentDoc.content) {
  throw new ApiError(400, "Comment content is the same as before");
}
  const commentOwner = oldCommentDoc.owner;
  console.log("comment owner is : ", commentOwner);

  if(userId.toString() !== commentOwner.toString()){
    throw new ApiError(403, "Forbidden")
  }

    const newComment = await Comment.findByIdAndUpdate(commentId,
      {
        content: trimmedComment
      },
     { new: true }
    )

    console.log("newcomment is :", newComment)
  

  if(!newComment){
    throw new ApiError(400, "Error while updating comment")
  }

  return res
  .status(200)
  .json(new ApiResponse(200, {comment: newComment}, "Comment updated successfully"))

});

const deleteComment = asyncHandler(async (req, res) => {
  // TODO: delete a comment
  const { commentId } = req.params;
  const userId = req.user._id;

  if(!commentId || !isValidObjectId(commentId)){
    throw new ApiError(400, "Invalid commentId")
  };

  if(!userId || !isValidObjectId(userId)){
    throw new ApiError(403, "invalid userId")
  }

  const comment = await Comment.findById(commentId);
  if(!comment){
throw new ApiError(404, "Comment not found")
  }
  if(comment.owner.toString() !== userId.toString()){
    throw new ApiError(403, "forbidden")
  }

  const deletedComment = await Comment.findByIdAndDelete(commentId);
  if(!deletedComment){
    throw new ApiError(500, "Failed to delete comment")
  }

  return res
  .status(200)
  .json(new ApiResponse(200, {}, "comment deleted successfully" ))

});

export { getVideoComments, addComment, updateComment, deleteComment };
