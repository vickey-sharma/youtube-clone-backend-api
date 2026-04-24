import mongoose, { isValidObjectId } from "mongoose"
import { Tweet } from "../models/tweet.model.js"
import { User } from "../models/user.model.js"
import { ApiError } from "../utils/ApiError.js"
import { ApiResponse } from "../utils/ApiResponse.js"
import { asyncHandler } from "../utils/asyncHandler.js"

const createTweet = asyncHandler(async (req, res) => {
    //TODO: create tweet
    const userId = req.user._id;
    if (!userId || !isValidObjectId(userId)) {
        throw new ApiError(400, "Invalid userId")
    }
    const { tweet } = req.body;
    if (!tweet || !tweet.trim()) {
        throw new ApiError(400, "Invalid tweet")
    }

    const addTweet = await Tweet.create({
        content: tweet.trim(),
        owner: userId
    })

    if (!addTweet) {
        throw new ApiError(400, "Error while creating tweet")
    }

    return res
        .status(201)
        .json(new ApiResponse(201, addTweet, "Tweet created successfully"))
})

const getUserTweets = asyncHandler(async (req, res) => {
    // TODO: get user tweets
    const { userId } = req.params;
    if (!userId || !isValidObjectId(userId)) {
        throw new ApiError(400, "Invalid userId")
    }

    const userExists = await User.exists({ _id: userId });

if (!userExists) {
    throw new ApiError(404, "User not found");
}

const { page = 1, limit = 10 } = req.query;

const pageNumber = Math.max(1, Number(page) || 1);
const limitNumber = Math.max(1, Math.min(50, Number(limit) || 10));

const skip = (pageNumber - 1) * limitNumber;

    const allUserTweets = await Tweet.aggregate([
        {
            $match: {
                owner: new mongoose.Types.ObjectId(userId)
            }
        },
         {
            $sort: { createdAt: -1 }
        },
        {
            $lookup: {
                from: "users",
                localField: "owner",
                foreignField: "_id",
                as: "ownerDetails",
                pipeline: [
{
    $project: {
        username: 1,
        fullName: 1,
        avatar: 1,

    }
}
                ]
            }
        },
        {
            $unwind: "$ownerDetails"
        },
        {
            $facet : {
                allTweets: [
                      { $skip: skip },
        { $limit: limitNumber },
                    {
                        $project: {
                            content: 1,
                            ownerDetails : 1,
                            createdAt: 1,
                            updatedAt: 1
                        }
                    }
                ],
                totalTweets : [
                    {
                        $count: "count"
                    }
                ]
            }
        }

    ])

const allTweets = allUserTweets?.[0]?.allTweets || [];
const totalTweets = allUserTweets?.[0]?.totalTweets?.[0]?.count || 0;

    return res
    .status(200)
    .json(new ApiResponse(200, {
           allTweets,
    totalTweets,
    page: pageNumber,
    limit: limitNumber
    },
    "All tweets fetched successfully"
))


})

const updateTweet = asyncHandler(async (req, res) => {
    //TODO: update tweet
    const userId = req.user._id;
    if(!userId || !isValidObjectId(userId)){
        throw new ApiError(400, "Invalid UserId")
}

const { tweetId } = req.params;
if(!tweetId || !isValidObjectId(tweetId)){
    throw new ApiError(400, "Invalid tweetId") 
}

const { tweet } = req.body;
    if(!tweet || tweet.trim() === ""){
        throw new ApiError(400, "Empty tweet message")
}


const tweetOwner = await Tweet.findById(tweetId);
if (!tweetOwner) {
    throw new ApiError(404, "Tweet not found");
}
if(userId.toString() !== tweetOwner.owner.toString()){
    throw new ApiError(401, "Unauthorized request")
}

const updatedTweet = await Tweet.findByIdAndUpdate(tweetId, {
    content: tweet.trim()
},
{ new: true }
)

if(!updatedTweet){
    throw new ApiError(400, "Erroor while updating tweet")
}

console.log("updatedTweet is : " , updatedTweet)


return res
.status(200)
.json(new ApiResponse(200, updatedTweet, "Tweet updated successfully"))




})

const deleteTweet = asyncHandler(async (req, res) => {
    //TODO: delete tweet
        const userId = req.user._id;
    if(!userId || !isValidObjectId(userId)){
        throw new ApiError(400, "Invalid UserId")
}

const { tweetId } = req.params;
if(!tweetId || !isValidObjectId(tweetId)){
    throw new ApiError(400, "Invalid tweetId") 
}

const tweetOwner = await Tweet.findById(tweetId);
if (!tweetOwner) {
    throw new ApiError(404, "Tweet not found");
}
if(userId.toString() !== tweetOwner.owner.toString()){
    throw new ApiError(401, "Unauthorized request")
}

const deletedTweet = await Tweet.findByIdAndDelete(tweetId)

if (!deletedTweet) {
    throw new ApiError(500, "Error while deleting tweet");
}

return res
.status(200)
.json(new ApiResponse(200, {deletedTweet}, "Tweet deleted successfully"))
})

console.log("git test update");

export {
    createTweet,
    getUserTweets,
    updateTweet,
    deleteTweet
}