import mongoose, {isValidObjectId} from "mongoose"
import {User} from "../models/user.model.js"
import { Subscription } from "../models/subscription.model.js"
import {ApiError} from "../utils/ApiError.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import {asyncHandler} from "../utils/asyncHandler.js"


const toggleSubscription = asyncHandler(async (req, res) => {
    const {channelId} = req.params
    // TODO: toggle subscription
    if(!channelId || !isValidObjectId(channelId)){
        throw new ApiError(400, "Invalid ChannelId")
    }

    const userId = req.user?._id;
    if(!userId || !isValidObjectId(userId)){
        throw new ApiError(401, "Unauthorized")
    }

    if(userId.toString() === channelId.toString()){
         throw new ApiError(400, "You cannot subscribe to your own channel");
    }

    const existingSubscription = await Subscription.findOne({
        subscriber: userId,
        channel: channelId
    })


let subscribed;
    if(existingSubscription){
await Subscription.deleteOne({
        subscriber: userId,
        channel: channelId
    })
    subscribed = false;
    } else {
        await Subscription.create({
            subscriber: userId,
        channel: channelId  
        })
        subscribed = true;
    }

    console.log(subscribed)

    return res
    .status(200)
    .json(new ApiResponse(200, { subscribed }, "Subscription toggled successfuly"))

})

// controller to return subscriber list of a channel  --add pagination (+1 subcriber scalability)
const getUserChannelSubscribers = asyncHandler(async (req, res) => {
    const {channelId} = req.params
    if(!channelId || !isValidObjectId(channelId)){
        throw new ApiError(400, "Invalid channelId")
    }

    const userId = req.user?._id;


    const getAllSubscribers = await Subscription.aggregate([
        {$match: {
            channel: new mongoose.Types.ObjectId(channelId)
        }},
        {$lookup:{
            from: "users",
            localField: "subscriber",
            foreignField: "_id",
            as: "subscriberDetails",
            pipeline:[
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
  $unwind: "$subscriberDetails"
},
        {
            $facet: {
                subscriberList: [
 {
            $project :{
                subscriberDetails : 1,
                channel : 1,
                createdAt: 1
            }
        },
                ],
                totalSubscribers: [
                    {
                        $count: "count"
                    }
                ]
            }
        }
    ])


const subscribers = getAllSubscribers?.[0]?.subscriberList || [];
const totalSubscribers =
getAllSubscribers?.[0]?.totalSubscribers?.[0]?.count || 0;

console.log('subscribers are : ', subscribers)
console.log('totalSubscribers aree : ', totalSubscribers)


 const isCurrentUserSubscribed = await Subscription.findOne({
    subscriber: userId,
    channel: channelId
})
// let isSubscribed;
// if(isCurrentUserSubscribed){
//     isSubscribed = true;
//     console.log("current user is subscribed")
// }else {
// isSubscribed = false;
// }

const isSubscribed = !!isCurrentUserSubscribed;

return res
.status(200)
.json(new ApiResponse(200, {
    subscribers : subscribers,
    totalSubscribers: totalSubscribers,
    isSubscribed: isSubscribed,
    
}, "All subscribers fetched successfully"))
})

// controller to return channel list to which user has subscribed
const getSubscribedChannels = asyncHandler(async (req, res) => {
    const { subscriberId } = req.params;
    if(!subscriberId || !isValidObjectId(subscriberId)){
        throw new ApiError(400, "Invalid subscriberId")
    }
const userId = req.user._id;
    if(!userId || !isValidObjectId(userId)){
        throw new ApiError(401, "Invalid user")
    }
if(userId.toString() !== subscriberId.toString()){
throw new ApiError(403, "Forbidden")
}

const subscribedChannelsByUser = await Subscription.aggregate([
    {$match: {
        subscriber:  new mongoose.Types.ObjectId(subscriberId)
    }},
    {
        $lookup:{
            from: "users",
            localField: "channel",
            foreignField: "_id",
            as: "channelDetails",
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
     $unwind: "$channelDetails"
   },
   {
    $facet :{
        subscribedToChannelList: [
            {
                $project: {
                           channelDetails: 1,
                           createdAt: 1
            }
        }
        ],
        totalSubscribedChannels: [
           { 
            $count : "count"
           }
        ]

    }
   } 
])

const subscribedToChannelList = subscribedChannelsByUser[0].subscribedToChannelList;
const totalSubscribedChannels =
subscribedChannelsByUser[0].totalSubscribedChannels[0]?.count || 0;

return res
.status(200)
.json(new ApiResponse(200, {
    subscribedToChannelList: subscribedToChannelList,
    totalSubscribedChannels: totalSubscribedChannels
}, "All channels subscribed by a user fetched successfully"))
})

export {
    toggleSubscription,
    getUserChannelSubscribers,
    getSubscribedChannels
}