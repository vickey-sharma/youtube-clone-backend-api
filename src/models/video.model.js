import mongoose, { Schema } from "mongoose";

import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2";

const videoSchemma = new Schema(
    {
title: {
    type: String,
required: true
},
description:{
   type: String,
required: true  
},
thumbnail: {
     type: String, //cloudinary url
required: true  
},
owner:{
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
},
videoFile: {
     type: String, //cloudinary url
required: true 
},
duration: {
    type: Number, //cloudinary url
    required: true
},
views: {
    type: Number, 
    default: 0
},
isPublished: {
    type: Boolean,
    default: true
}

    },
    {timestamps: true}
)




videoSchemma.plugin(mongooseAggregatePaginate)

export const Video = mongoose.model("Video", videoSchemma)