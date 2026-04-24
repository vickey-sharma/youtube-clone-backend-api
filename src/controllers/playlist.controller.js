import mongoose, {isValidObjectId} from "mongoose"
import {Playlist} from "../models/playlist.model.js"
import {ApiError} from "../utils/ApiError.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import {asyncHandler} from "../utils/asyncHandler.js"


const createPlaylist = asyncHandler(async (req, res) => {
    //TODO: create playlist
    const {name, description} = req.body;
    if(!name || !name.trim() || !description || !description.trim()){
        throw new ApiError(400, "Missing name or description")
    }

const { videoId } = req.params;
if(videoId && !isValidObjectId(videoId)){
    throw new ApiError(400, "Invalid videoId")
}

const userId = req.user._id;
if(!userId || !isValidObjectId(userId)){
    throw new ApiError(400, "Invalid userId")
}    

const existingPlaylistName = await Playlist.findOne({
    name: name.trim(),
    owner: userId
})
if(existingPlaylistName){
    throw new ApiError(409, "Playlist name already exist. Try a different name")
}

const playlist = await Playlist.create({
   name: name.trim(),
   description: description.trim(),
   videos: videoId ? [ videoId ] : [],
   owner: userId
})

// if(!playlist){
//     throw new ApiError(400, "Error while creating playlist")
// }

return res
.status(201)
.json(new ApiResponse(201, playlist, "Playlist created successfully"))
})

const getUserPlaylists = asyncHandler(async (req, res) => {
    //TODO: get user playlists
    const {userId} = req.params;
    if(!userId || !isValidObjectId(userId)){
        throw new ApiError(400, "Invalid userId")
    };

   const { page = 1, limit = 10 } = req.query;

const pageNumber = Math.max(1, Number(page) || 1);
const limitNumber = Math.max(1, Math.min(50, Number(limit) || 10));

const skip = (pageNumber - 1) * limitNumber;


    const allPlaylist = await Playlist.aggregate([
        {$match: {
            owner: new mongoose.Types.ObjectId(userId)
        }
    },
    {
      $project :{
        _id: 1,
        name: 1,
        description: 1,
       totalVideosInPlaylist: { $size: "$videos" },
        owner: 1,
        createdAt: 1
      }
    },
 {
    $sort: { createdAt : -1 }
 },
  {
            $skip: skip
        },
        {
            $limit: limitNumber
        }
    ])

  

    return res
    .status(200)
    .json(new ApiResponse(200,  {
                playlists: allPlaylist,
                pageNumber,
                limitNumber
            },
"All playlists fetched successfully"))
    
})

const getPlaylistById = asyncHandler(async (req, res) => {
    //TODO: get playlist by id
    const {playlistId} = req.params
     if(!playlistId || !isValidObjectId(playlistId)){
        throw new ApiError(400, "Invalid playlistId")
    }

    const userId = req.user._id;
    if(!userId || !isValidObjectId(userId)){
        throw new ApiError(400, "Invalid userId")
    }


    const playlist = await Playlist.aggregate([
        {
            $match:{
                _id: new mongoose.Types.ObjectId(playlistId),
                owner: new mongoose.Types.ObjectId(userId)
            }
        },
        {
            $lookup: {
                from: "videos",
                localField: "videos",
                foreignField: "_id",
                as: "videoDetails",
                pipeline: [
                    {
                        $project: {
                            _id: 1,
                            title: 1,
                            videoFile: 1,
                            description: 1,
                            thumbnail: 1,
                            owner: 1,
                            duration: 1,
                            views: 1,
                            createdAt: 1

                        }
                    }
                ]
            }
        },
         {
            $addFields: {
                totalVideosInPlaylist: {
                    $size: "$videos"
                }
            }
        },
            {
            $project: {
                _id: 1,
                name: 1,
                description: 1,
                createdAt: 1,
                updatedAt: 1,
                owner: 1,
                videoDetails: 1,
                totalVideosInPlaylist: 1
            }
        }
    ])

    if(!playlist.length){
        throw new ApiError(404, "Playlist not found")
    }

    return res
    .status(200)
    .json(new ApiResponse(200, { playlist: playlist[0] }, "Playlist with Id fetched successfully"))
})

const addVideoToPlaylist = asyncHandler(async (req, res) => {
    const {playlistId, videoId} = req.params
})

const removeVideoFromPlaylist = asyncHandler(async (req, res) => {
    const {playlistId, videoId} = req.params
    // TODO: remove video from playlist

})

const deletePlaylist = asyncHandler(async (req, res) => {
    const {playlistId} = req.params
    // TODO: delete playlist
})

const updatePlaylist = asyncHandler(async (req, res) => {
    const {playlistId} = req.params
    const {name, description} = req.body
    //TODO: update playlist
})

export {
    createPlaylist,
    getUserPlaylists,
    getPlaylistById,
    addVideoToPlaylist,
    removeVideoFromPlaylist,
    deletePlaylist,
    updatePlaylist
}