import mongoose, { isValidObjectId } from "mongoose"
import {Video} from "../models/video.model.js"
import {Subscription} from "../models/subscription.model.js"
import {Like} from "../models/like.model.js"
import {ApiError} from "../utils/ApiError.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import {asyncHandler} from "../utils/asyncHandler.js"

const getChannelStats = asyncHandler(async (req, res) => {
    // TODO: Get the channel stats like total video views, total subscribers, total videos, total likes etc.
    const { channelId } = req.params;
    if(!channelId || !isValidObjectId(channelId)){
        throw new ApiError(400, "Invalid channelId")
    }

//     const userId = req.user._id;
// if(!userId || !isValidObjectId(userId)){
//     throw new ApiError(400, "Invalid userId")
// }

const totalVideosByChannel = await Video.aggregate([
    { $match: {
        owner: new mongoose.Types.ObjectId(channelId)
    }
},
{
    $project: {
        _id: 1,
        thumbnail: 1,
        videoFile: 1,
        title: 1,
        description: 1,
        duration: 1,
        views: 1,
        createdAt: 1,

    }
},
{
    $lookup: {
from: "likes",
let : { videoId: "$_id" },
pipeline: [
    {
        $match:{
            $expr:{
                $eq: ["$video", "$$videoId"]
            }
        }
    },
    {
        $count: "totalLikes"
      }
],
 as: "totalLikes"
    }
},
{
    $facet: {
        videos: [
            {
                $project: {
        _id: 1,
        thumbnail: 1,
        videoFile: 1,
        title: 1,
        description: 1,
        duration: 1,
        views: 1,
        createdAt: 1,
        totalLikes: 1
    }  
            }
        ],
        totalVideos: [
          {
              $count: "count"
        }
        ]
    }
}
])

const videos = totalVideosByChannel?.[0]?.videos || [];
const totalVideos = totalVideosByChannel?.[0]?.totalVideos?.[0]?.count || 0;



const totalChannelSubscribers = await Subscription.aggregate([
    { $match: {
        channel: new mongoose.Types.ObjectId(channelId)
    }
},
{
    $count: "totalSubscribers"
}
])

const totalSubscribers = totalChannelSubscribers?.[0]?.totalSubscribers || 0;

const userChannelDetails = await User.aggregate([
    {
        $match: {
            _id: new mongoose.Types.ObjectId(channelId)
        }
    },
    {
        $project: {
username: 1,
fullName: 1,
avatar: 1,
coverImage: 1,
createdAt: 1
        }
    }
])
const channelDetails = userChannelDetails?.[0] || null;

return res
.status(200)
.json(new ApiResponse(200, {
    videos,
    totalVideos,
    totalSubscribers,
    channelDetails
}, "Channel details fetched successfully"))
})





const getChannelVideos = asyncHandler(async (req, res) => {
    // TODO: Get all the videos uploaded by the channel
})

export {
    getChannelStats, 
    getChannelVideos
    }